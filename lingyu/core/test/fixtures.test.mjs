import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, view, today, week, acceptAnalysis, analysisRequest, scales, kindsOf, OTHER_KEY } from '../index.mjs';
import { sessionFixtures, analysisFixtures, sessionRecord, fixtureLog, setPath, UTC } from './support.mjs';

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
    'weakness_only_natural', 'quote_without_grade'];
  for (const a of analyses) {
    assert.equal(a.file, a.session + '.json');
    const names = a.bad.map(b => b.name);
    for (const n of required) assert.ok(names.includes(n), a.session + ' lacks ' + n);
    assert.equal(new Set(names).size, names.length, 'names are distinct');
  }
});

// What the good answer must come to: the same, with each `wrong` quote a weak point's quote and each
// `natural` quote a tip. Written out here by hand as the test's own oracle; acceptAnalysis decides it in code.
const stripGrade = ({ grade, ...quote }) => quote;
const expectedFinding = a => ({
  session: a.session,
  ...a.good,
  weaknesses: a.good.weaknesses.map(w => ({ ...w, quotes: w.quotes.filter(q => q.grade === 'wrong').map(stripGrade) })),
  tips: a.good.weaknesses.flatMap(w => w.quotes).filter(q => q.grade === 'natural').map(stripGrade),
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

  test('analysis ' + a.session + ': every wrong quote of the good answer is a planted line of that weakness, every natural one a planted_natural line', () => {
    for (const w of a.good.weaknesses) {
      for (const q of w.quotes) {
        const talk = sessions.find(s => s.id === q.session);
        if (q.grade === 'natural') {
          assert.ok(talk.planted_natural.some(n => n.line === q.line && n.text === q.text), w.key + ' natural quote ' + q.session + ' line ' + q.line + ' is not planted_natural');
          continue;
        }
        assert.equal(q.grade, 'wrong', 'every quote of a good answer carries a grade');
        const planted = talk.planted.find(p => p.key === w.key);
        assert.ok(planted && planted.lines.includes(q.line), w.key + ' quotes ' + q.session + ' line ' + q.line + ', which is not planted for it');
      }
    }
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
      // The tips are the good answer's natural quotes unless the case says otherwise (a refused weak point keeps its natural quotes).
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
    s.lines.forEach((l, i) => assert.ok(instruction.includes((i + 1) + '. ' + (l.who === 'student' ? 'STUDENT' : 'TEACHER') + ': ' + l.text), s.id + ' line ' + (i + 1)));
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
  // en-intro 6, 8; en-standup 6, 8 and en-intro 6 again (counted once); en-ielts 6, 20, 32
  assert.equal(past.count, 7);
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
  assert.ok(!/streak|missed|lapse|overdue/i.test(ours));
  const v = view(log, NOW, UTC);
  for (const w of v.weaknesses) assert.deepEqual(Object.keys(w).sort(), ['count', 'first_seen', 'key', 'label', 'language', 'last_seen', 'quotes', 'trend']);
  for (const t of v.tips) assert.deepEqual(Object.keys(t).sort(), ['better', 'language', 'line', 'session', 'text']);
});

test('a made finding of a fixture talk round-trips through the log', () => {
  const records = fixtureLog();
  const finding = records.find(r => r.id === 'finding-en-intro');
  assert.equal(finding.weaknesses.length, 4);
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
    assert.deepEqual(schema.properties.weaknesses.items.properties.quotes.items.required, ['text', 'better', 'grade']);
    assert.deepEqual(schema.properties.weaknesses.items.properties.quotes.items.properties.grade.enum, ['wrong', 'natural']);
    assert.match(instruction, /copied letter for letter/);
    assert.match(instruction, /exactly as spoken/);
    assert.match(instruction, /JSON object/);
  }
});

test('analysisRequest: explains the two grades, the choose-natural rule, and that only wrong quotes make a weak point', () => {
  for (const s of sessions) {
    const { instruction } = requestFor(s.id, null, { meaningLanguage: 'English' });
    assert.match(instruction, /grade is required on every quote/);
    assert.match(instruction, /- wrong: a mistake/);
    assert.match(instruction, /- natural: acceptable as said, but a more standard or more natural form exists/);
    assert.match(instruction, /casual talk is natural at most/);
    assert.match(instruction, /When unsure between the two, choose natural/);
    assert.match(instruction, /Only wrong quotes count toward a weak point/);
    assert.match(instruction, /at least 2 quotes graded wrong/);
    assert.match(instruction, /simply fine is not a quote/);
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
