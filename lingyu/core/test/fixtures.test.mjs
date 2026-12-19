import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDrillAnswer } from '../analysis.mjs';
import { make, view, today, week, acceptAnalysis, analysisRequest, scales, kindsOf, natureOf, quotesNeeded, OTHER_KEY } from '../index.mjs';
import { NO_STREAK, sessionFixtures, analysisFixtures, sessionRecord, fixtureLog, setPath, UTC } from './support.mjs';

const sessions = sessionFixtures();
const analyses = analysisFixtures();
const HAN = /\p{Script=Han}/u;
const studentLines = s => s.lines.filter(l => l.who === 'student');

test('there are six talks: three English and three Chinese', () => {
  assert.deepEqual(sessions.map(s => s.id).sort(), ['en-ielts', 'en-intro', 'en-standup', 'zh-intro', 'zh-market', 'zh-weekend']);
  assert.equal(sessions.filter(s => s.language === 'en').length, 3);
  assert.equal(sessions.filter(s => s.language === 'zh').length, 3);
});

for (const s of sessions) {
  test('talk ' + s.id + ': a valid session record of 30 to 50 lines, Alex, planted mistakes on student lines', () => {
    assert.equal(s.file, s.id + '.json');
    assert.ok(scales[s.language], 'language has a scale');
    sessionRecord(s); // make() validates it
    assert.ok(s.lines.length >= 30 && s.lines.length <= 50, 'lines: ' + s.lines.length);
    assert.ok(s.profile.startsWith('Alex'), 'the student is Alex');
    assert.ok(studentLines(s).length >= 12 && s.lines.filter(l => l.who === 'teacher').length >= 12);
    s.lines.forEach((l, i) => assert.ok(l.text.trim() === l.text && l.text.length > 0, 'line ' + (i + 1) + ' is trimmed and not empty'));
    assert.ok(s.planted.length >= 3, 'at least three planted weaknesses');
    assert.ok(s.planted_natural.length >= 1, 'at least one line that is fine as said but has a more standard form');
    const wrongLines = new Set(s.planted.flatMap(p => p.lines));
    for (const n of s.planted_natural) {
      const line = s.lines[n.line - 1];
      assert.ok(line && line.who === 'student' && line.text.includes(n.text), s.id + ': planted_natural line ' + n.line + ' holds its text');
      assert.ok(n.better.trim() && n.better.trim() !== n.text.trim(), 'a more standard form is given');
      assert.ok(!wrongLines.has(n.line), s.id + ': line ' + n.line + ' is natural, not planted wrong');
    }
    for (const p of s.planted) {
      assert.match(p.key, /^[a-z][a-z0-9_]*$/);
      assert.deepEqual(p.lines, p.lines.slice().sort((x, y) => x - y), p.key + ' lines sorted');
      assert.equal(new Set(p.lines).size, p.lines.length, p.key + ' lines distinct');
      for (const n of p.lines) {
        const line = s.lines[n - 1];
        assert.ok(line && line.who === 'student', p.key + ': line ' + n + ' is a student line');
      }
    }
  });
}

test('the talks speak the language they are labelled with', () => {
  for (const s of sessions) {
    for (const l of studentLines(s)) assert.equal(HAN.test(l.text), s.language === 'zh', s.id + ': ' + l.text);
  }
});

test('first-meeting talks: the teacher asks about study history, job, goal and the hardest situation', () => {
  const ask = (id, patterns) => {
    const teacher = sessions.find(s => s.id === id).lines.filter(l => l.who === 'teacher').map(l => l.text).join('\n');
    for (const p of patterns) assert.match(teacher, p, id + ' never asks ' + p);
  };
  ask('en-intro', [/how long have you been studying/i, /what kind of software|job|work on/i, /goal/i, /hardest/i]);
  ask('zh-intro', [/学了多长时间/, /为了工作|工作/, /为什么想学中文/, /哪个场合对你最难/]);
});

// ---- analyses -----------------------------------------------------------------------------------
test('every talk has an analyses file with a good answer and the named defects', () => {
  assert.deepEqual(analyses.map(a => a.session).sort(), sessions.map(s => s.id).sort());
  const required = ['quote_nobody_said', 'quote_of_teacher_line', 'weakness_with_one_quote', 'level_off_the_scale', 'level_range_three_steps', 'word_not_in_the_talk',
    'quote_without_correction', 'correction_equals_the_quote', 'unknown_key', 'quote_with_no_hints_is_located_by_code', 'wrong_line_hint_is_accepted',
    'tip_without_correction', 'tip_nobody_said', 'tip_on_a_mistake_line', 'tips_not_a_list'];
  for (const a of analyses) {
    assert.equal(a.file, a.session + '.json');
    const names = a.bad.map(b => b.name);
    for (const n of required) assert.ok(names.includes(n), a.session + ' lacks ' + n);
    assert.equal(new Set(names).size, names.length, 'names are distinct');
  }
});

// What the good answer must come to: the same, with each tip placed (session and line written by code).
// The planted_natural lines are the oracle for where the tips go; acceptAnalysis decides it in code.
const expectedFinding = a => ({
  session: a.session,
  ...a.good,
  tips: sessions.find(s => s.id === a.session).planted_natural.map(n => ({ session: a.session, line: n.line, text: n.text, better: n.better })),
});

const logFor = a => a.log.map(id => sessionRecord(sessions.find(s => s.id === id)));
const sessionOf = (a, records) => records.find(r => r.id === a.session);

for (const a of analyses) {
  test('analysis ' + a.session + ': the good answer is accepted whole', () => {
    const records = logFor(a);
    const result = acceptAnalysis(a.good, sessionOf(a, records), records);
    assert.deepEqual(result, { finding: expectedFinding(a) });
  });

  test('analysis ' + a.session + ': every planted_natural line comes out as a tip, none as a weak point', () => {
    const talk = sessions.find(s => s.id === a.session);
    const records = logFor(a);
    const { finding } = acceptAnalysis(a.good, sessionOf(a, records), records);
    assert.deepEqual(finding.tips.map(t => [t.line, t.text, t.better]), talk.planted_natural.map(n => [n.line, n.text, n.better]));
    for (const w of finding.weaknesses) assert.ok(w.quotes.every(q => !talk.planted_natural.some(n => n.line === q.line)), w.key + ' holds a natural line');
  });

  test('analysis ' + a.session + ': every quote of the good answer is a planted line of that weakness, every tip a planted_natural line, no grade anywhere', () => {
    assert.ok(!JSON.stringify(a.good).includes('grade'), 'the answer has no grade field');
    for (const w of a.good.weaknesses) {
      for (const q of w.quotes) {
        const talk = sessions.find(s => s.id === q.session);
        const planted = talk.planted.find(p => p.key === w.key);
        assert.ok(planted && planted.lines.includes(q.line), w.key + ' quotes ' + q.session + ' line ' + q.line + ', which is not planted for it');
      }
    }
    const talk = sessions.find(s => s.id === a.session);
    assert.deepEqual(a.good.tips, talk.planted_natural.map(n => ({ text: n.text, better: n.better })), 'the answer\'s tips are the planted_natural lines');
  });

  test('analysis ' + a.session + ': every weak point of the good answer meets the quotes its nature needs', () => {
    const language = sessions.find(s => s.id === a.session).language;
    for (const w of a.good.weaknesses) assert.ok(w.quotes.length >= quotesNeeded(language, w.key), w.key + ' has ' + w.quotes.length);
  });

  for (const bad of a.bad) {
    test('analysis ' + a.session + ': ' + bad.name + ' is caught', () => {
      assert.equal(bad.patch.length, 1, 'one defect only');
      const answer = JSON.parse(JSON.stringify(a.good));
      for (const p of bad.patch) setPath(answer, p.path, p.value);
      const records = logFor(a);
      const result = acceptAnalysis(answer, sessionOf(a, records), records);
      assert.deepEqual(result.rejected, bad.expect.rejected, 'rejections'); // no `rejected` in the case: the answer is accepted whole
      assert.equal(Boolean(result.finding), bad.expect.has_finding, 'has a finding');
      assert.deepEqual(result.finding ? result.finding.weaknesses.map(w => w.key) : [], bad.expect.kept_weaknesses, 'weaknesses kept');
      // The tips are the good answer's tips unless the case says otherwise.
      const goodTips = expectedFinding(a).tips.map(t => t.text);
      assert.deepEqual(result.finding ? result.finding.tips.map(t => t.text) : [], result.finding ? bad.expect.tips || goodTips : [], 'tips kept');
      for (const p of bad.expect.placed || []) { // the code, not the model, wrote session and line
        const quote = result.finding.weaknesses.find(w => w.key === p.weakness).quotes[p.index];
        assert.deepEqual({ session: quote.session, line: quote.line, text: quote.text }, { session: p.session, line: p.line, text: p.text }, 'where the quote was placed');
      }
      if (result.finding) {
        const untouched = bad.name === 'word_not_in_the_talk' ? answer.words.slice(0, 4) : answer.words;
        assert.deepEqual(result.finding.level, answer.level);
        assert.deepEqual(result.finding.words, untouched, 'the words are kept');
        assert.deepEqual(result.finding.strengths, answer.strengths, 'the strengths are kept');
      }
    });
  }
}

test('analysisRequest: lines are numbered from 1, the same base acceptAnalysis uses', () => {
  for (const s of sessions) {
    const { instruction, schema } = analysisRequest(sessionRecord(s), view([], '2026-11-30T00:00:00.000Z', UTC), { meaningLanguage: 'English' });
    const drilled = (l, i) => l.who === 'student' && isDrillAnswer(s.lines, i); // marked [drill], and then the mark is the only addition
    s.lines.forEach((l, i) => assert.ok(instruction.includes((i + 1) + '. ' + (l.who === 'student' ? 'STUDENT' : 'TEACHER') + (drilled(l, i) ? ' [drill]' : '') + ': ' + l.text), s.id + ' line ' + (i + 1)));
    assert.ok(instruction.includes(scales[s.language].join(', ')));
    assert.ok(instruction.includes('Session id: ' + s.id));
    assert.deepEqual(schema.required, ['level', 'strengths', 'weaknesses', 'words']);
  }
});

test('analysisRequest: tells the model what is already known, for that language only', () => {
  const records = fixtureLog();
  const talk = sessionRecord(sessions.find(s => s.id === 'en-standup'));
  const { instruction } = analysisRequest(talk, view(records, '2026-11-30T00:00:00.000Z', UTC), { meaningLanguage: 'English' });
  assert.ok(instruction.includes('She teach me many things when I was a child.'), 'a known quote of the same language is shown');
  assert.ok(!instruction.includes('measure_word') && !instruction.includes('三个斤'));
});

// ---- the views over the whole fixture log --------------------------------------------------------
const NOW = '2026-11-30T12:00:00.000Z';

test('view of the English talks: level, weaknesses and trend by hand-checked numbers', () => {
  const v = view(fixtureLog().filter(r => !r.id.endsWith('zh-intro') && !r.id.includes('zh-')), NOW, UTC);
  assert.deepEqual(Object.keys(v.level), ['en']);
  // three findings, levels B1..B2 each: the median is B1..B2 and it is no longer calibrating
  assert.deepEqual(v.level.en, { low: 'B1', high: 'B2', calibrating: false, confidence: 'normal', findings: 3 });
  const past = v.weaknesses.find(w => w.key === 'past_tense_dropped');
  // en-intro 6, 8, 24, 40; en-standup 6, 8 and en-intro 6 again (counted once); en-ielts 6, 20, 32
  assert.equal(past.count, 9);
  assert.equal(past.first_seen, '2026-11-02T19:30:00.000Z');
  assert.equal(past.last_seen, '2026-11-04T19:30:00.000Z');
});

test('view of the Chinese talks: levels, one weakness across three talks', () => {
  const v = view(fixtureLog().filter(r => !r.id.includes('en-')), NOW, UTC);
  assert.deepEqual(v.level.zh, { low: 'HSK 2', high: 'HSK 3', calibrating: false, confidence: 'normal', findings: 3 });
  const measure = v.weaknesses.find(w => w.key === 'measure_word');
  // zh-intro 8, 20; zh-market 6, 10, 18; zh-weekend 22 (its quotes of market 6 and intro 8 are counted once)
  assert.equal(measure.count, 6);
  // last two talks (market 3 + weekend 1 quotes over 20 + 19 student lines) against intro (2 over 19)
  assert.deepEqual(measure.trend, { last: 1.03, before: 1.05, direction: 'down' });
});

test('view of the fixture log: every planted_natural line is a tip of its talk, and no weak point holds one', () => {
  const v = view(fixtureLog(), NOW, UTC);
  const planted = sessions.flatMap(s => s.planted_natural.map(n => [s.id, n.line, n.text]));
  assert.equal(planted.length, 6);
  assert.deepEqual(v.tips.map(t => [t.session, t.line, t.text]).sort(), planted.slice().sort());
  const naturalPlaces = new Set(planted.map(([id, line]) => id + '#' + line));
  for (const w of v.weaknesses) for (const q of w.quotes) assert.ok(!naturalPlaces.has(q.session + '#' + q.line), w.key + ' holds ' + q.text);
});

test('view of the fixture log: last_finding is the finding of the latest talk', () => {
  const v = view(fixtureLog(), NOW, UTC);
  assert.equal(v.last_finding.session, 'zh-weekend');
  assert.deepEqual(view([], NOW, UTC).last_finding, null);
});

test('both languages in one log keep their levels apart', () => {
  const v = view(fixtureLog(), NOW, UTC);
  assert.deepEqual(Object.keys(v.level).sort(), ['en', 'zh']);
  assert.equal(v.weaknesses.filter(w => w.key === 'word_order' && w.language === 'zh').length, 1);
});

test('views carry no sentence for the student: only keys, labels, numbers and quotes', () => {
  const log = fixtureLog();
  const ours = JSON.stringify([view(log, NOW, UTC), today(log, NOW, UTC), week(log, NOW, UTC)]);
  assert.ok(!NO_STREAK.test(ours));
  const v = view(log, NOW, UTC);
  for (const w of v.weaknesses) assert.deepEqual(Object.keys(w).sort(), ['count', 'first_seen', 'key', 'label', 'language', 'last_seen', 'nature', 'quotes', 'trend']);
  for (const t of v.tips) assert.deepEqual(Object.keys(t).sort(), ['better', 'language', 'line', 'session', 'text']);
});

test('a made finding of a fixture talk round-trips through the log', () => {
  const records = fixtureLog();
  const finding = records.find(r => r.id === 'finding-en-intro');
  assert.equal(finding.weaknesses.length, 5);
  assert.ok(make('objection', { finding: finding.id, what: 'I do not think so' }, { device: 'phone', now: NOW, id: 'obj-1' }));
});

// ---- round 2: the request, the key lists, the planted keys ------------------------------------------
const requestFor = (id, known, options) => analysisRequest(sessionRecord(sessions.find(s => s.id === id)), known || view([], NOW, UTC), options);

test('analysisRequest: lists the declared keys of the language, the free key, and the copy rules', () => {
  for (const s of sessions) {
    const { instruction, schema } = requestFor(s.id, null, { meaningLanguage: 'English' });
    for (const k of kindsOf(s.language)) assert.ok(instruction.includes('- ' + k.key + ': ' + k.label), s.id + ' lists ' + k.key);
    for (const other of ['en', 'zh'].filter(l => l !== s.language)) {
      for (const k of kindsOf(other).filter(k => !kindsOf(s.language).some(m => m.key === k.key))) assert.ok(!instruction.includes('- ' + k.key + ':'), s.id + ' must not list ' + k.key);
    }
    assert.deepEqual(schema.properties.weaknesses.items.properties.key.enum, kindsOf(s.language).map(k => k.key).concat(OTHER_KEY));
    assert.deepEqual(schema.properties.weaknesses.items.properties.quotes.items.required, ['text', 'better']);
    assert.ok(!('grade' in schema.properties.weaknesses.items.properties.quotes.items.properties), 'a quote has no grade');
    assert.deepEqual(schema.properties.tips.items.required, ['text', 'better']);
    assert.ok(!schema.required.includes('tips'), 'tips may be left out');
    assert.match(instruction, /copied letter for letter/);
    assert.match(instruction, /exactly as spoken/);
    assert.match(instruction, /JSON object/);
  }
});

test('analysisRequest: lists each key with its nature, explains mistake and habit, and asks for tips apart from the weak points', () => {
  for (const s of sessions) {
    const { instruction } = requestFor(s.id, null, { meaningLanguage: 'English' });
    for (const k of kindsOf(s.language)) assert.ok(instruction.includes('- ' + k.key + ': ' + k.label + ' (' + k.nature + ')'), s.id + ' shows the nature of ' + k.key);
    assert.match(instruction, /A key whose nature is mistake: every quote is a sentence that is wrong as said/);
    assert.match(instruction, /It needs at least 2 quotes\./);
    assert.match(instruction, /A key whose nature is habit: every quote is fine by itself and the pattern is the weak point/);
    assert.match(instruction, /It needs at least 3 quotes, from different lines\./);
    assert.match(instruction, /- tips: a list at the top of the answer, apart from weaknesses/);
    assert.match(instruction, /When unsure whether a sentence is wrong or only less standard, make it a tip/);
    assert.match(instruction, /A sentence that is a quote of a weak point is not also a tip/);
    assert.match(instruction, /simply fine and shows no pattern is not a quote/);
    assert.ok(!/grade|natural:/.test(instruction), 'no grade is asked for');
  }
});

test('analysisRequest: word meanings are in the native_language fact, else the language the caller names', () => {
  const withFact = view([make('fact', { key: 'native_language', value: 'Portuguese' }, { device: 'mac', now: '2026-11-01T00:00:00.000Z', id: 'nl' })], NOW, UTC);
  assert.match(requestFor('en-intro', withFact, { meaningLanguage: 'English' }).instruction, /Write each meaning in Portuguese\./);
  assert.match(requestFor('en-intro', null, { meaningLanguage: 'English' }).instruction, /Write each meaning in English\./);
  assert.throws(() => requestFor('en-intro', null), TypeError);
  assert.throws(() => requestFor('en-intro', null, {}), TypeError);
});

test('the declared keys: plain ids, no repeats inside a language, other is not one of them, nothing a transcript cannot show', () => {
  for (const language of Object.keys(scales)) {
    const keys = kindsOf(language).map(k => k.key);
    assert.ok(keys.length >= 5, language + ' has a useful list');
    assert.equal(new Set(keys).size, keys.length, language + ' keys are distinct');
    for (const k of kindsOf(language)) {
      assert.match(k.key, /^[a-z][a-z0-9_]*$/);
      assert.ok(k.label.trim().length > 0 && k.key !== OTHER_KEY);
      assert.ok(!/pronunc|tone|accent/i.test(k.key + ' ' + k.label), k.key + ' is not something a transcript can show');
    }
  }
  assert.ok(kindsOf('xx').length === 0, 'a language with no list has none');
});

test('every planted key and every key of a good answer is declared for its language', () => {
  for (const s of sessions) {
    const declared = kindsOf(s.language).map(k => k.key);
    for (const p of s.planted) assert.ok(declared.includes(p.key), s.id + ' plants ' + p.key);
  }
  for (const a of analyses) {
    const language = sessions.find(s => s.id === a.session).language;
    for (const w of a.good.weaknesses) assert.ok(kindsOf(language).some(k => k.key === w.key && k.label === w.label), a.session + ' good answer uses ' + w.key);
  }
});

test('every quote of a good answer carries a correction that is not the quote', () => {
  for (const a of analyses) {
    for (const w of a.good.weaknesses) for (const q of w.quotes) assert.ok(q.better.trim() && q.better.trim() !== q.text.trim(), a.session + ' ' + q.text);
  }
});

// ---- round 4: the answer's shape (mistake and habit keys, top-level tips) -----------------------------
const answerOf = id => JSON.parse(JSON.stringify(analyses.find(a => a.session === id).good));
const acceptFor = (id, answer) => {
  const a = analyses.find(x => x.session === id);
  const records = logFor(a);
  return acceptAnalysis(answer, sessionOf(a, records), records);
};

test('every declared key has a nature, and the repeated-words and short-answers keys are the habits', () => {
  for (const language of Object.keys(scales)) {
    for (const k of kindsOf(language)) assert.ok(['mistake', 'habit'].includes(k.nature), language + '/' + k.key);
    assert.deepEqual(kindsOf(language).filter(k => k.nature === 'habit').map(k => k.key), ['repeated_vocabulary', 'short_answers']);
    assert.equal(natureOf(language, 'other'), 'mistake');
    assert.equal(natureOf(language, 'nothing_declared'), null);
    assert.equal(quotesNeeded(language, 'word_order'), 2);
    assert.equal(quotesNeeded(language, 'short_answers'), 3);
  }
});

test('a habit with two quotes is refused; with three it is kept, each quote fine alone', () => {
  const two = answerOf('en-ielts');
  const habit = two.weaknesses.find(w => w.key === 'repeated_vocabulary');
  assert.equal(habit.quotes.length, 3);
  habit.quotes.pop();
  const refused = acceptFor('en-ielts', two);
  assert.deepEqual(refused.rejected, [{ path: 'weaknesses.' + two.weaknesses.indexOf(habit), why: 'weakness_too_few_quotes' }]);
  assert.ok(!refused.finding.weaknesses.some(w => w.key === 'repeated_vocabulary'));
  assert.ok(acceptFor('en-ielts', answerOf('en-ielts')).finding.weaknesses.some(w => w.key === 'repeated_vocabulary'));
});

test('a mistake with two quotes is kept', () => {
  const kept = acceptFor('en-intro', answerOf('en-intro')).finding.weaknesses.find(w => w.key === 'wrong_preposition');
  assert.equal(kept.quotes.length, 2);
});

test('a quote carrying a grade field is a mistake by position: the field is ignored', () => {
  const answer = answerOf('en-ielts');
  answer.weaknesses.forEach(w => w.quotes.forEach(q => { q.grade = 'natural'; }));
  const result = acceptFor('en-ielts', answer);
  assert.deepEqual(result.finding.weaknesses.map(w => w.key), answerOf('en-ielts').weaknesses.map(w => w.key));
  assert.ok(!JSON.stringify(result.finding).includes('grade'));
});

test('an answer with no tips list has no tips and is accepted whole', () => {
  const answer = answerOf('en-ielts');
  delete answer.tips;
  const result = acceptFor('en-ielts', answer);
  assert.deepEqual(result.finding.tips, []);
  assert.equal(result.rejected, undefined);
});

test('a tip on a line that is a habit quote is dropped: the weak point holds the line', () => {
  const answer = answerOf('en-intro');
  answer.tips = [{ text: 'Backend. Payment system for small shops.', better: 'I work on backend systems.' }];
  const result = acceptFor('en-intro', answer);
  assert.deepEqual(result.rejected, [{ path: 'tips.0', why: 'quote_duplicate' }]);
  assert.deepEqual(result.finding.tips, []);
});

test('a tip is located by code: the line is written by the code, a wrong hint does not matter', () => {
  const answer = answerOf('zh-market');
  answer.tips = [{ text: answer.tips[0].text, better: answer.tips[0].better, session: 'nowhere', line: 3 }];
  const result = acceptFor('zh-market', answer);
  assert.deepEqual(result.finding.tips.map(t => [t.session, t.line]), [['zh-market', 16]]);
});

test('the habit trend is its own count, never a rate; a mistake trend stays a rate', () => {
  const records = fixtureLog().filter(r => r.id.includes('en-'));
  const v = view(records, NOW, UTC);
  const habit = v.weaknesses.find(w => w.key === 'repeated_vocabulary');
  assert.equal(habit.nature, 'habit');
  // en-ielts holds the habit's 3 quotes; the last two talks are en-ielts and en-standup, the one before is en-intro: 3 quotes over 2 talks, 0 over 1.
  assert.deepEqual(habit.trend, { last: 1.5, before: 0, direction: 'up' }, 'a count per talk, not a rate per ten lines');
  const past = v.weaknesses.find(w => w.key === 'past_tense_dropped');
  assert.equal(past.nature, 'mistake');
  assert.ok(!Number.isInteger(past.trend.last), 'a rate: ' + JSON.stringify(past.trend));
});
