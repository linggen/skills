import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, view, today, week, acceptAnalysis, analysisRequest, scales } from '../index.mjs';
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
test('every talk has an analyses file with a good answer and the six named defects', () => {
  assert.deepEqual(analyses.map(a => a.session).sort(), sessions.map(s => s.id).sort());
  const required = ['quote_nobody_said', 'quote_of_teacher_line', 'weakness_with_one_quote', 'level_off_the_scale', 'level_range_three_steps', 'word_not_in_the_talk'];
  for (const a of analyses) {
    assert.equal(a.file, a.session + '.json');
    const names = a.bad.map(b => b.name);
    for (const n of required) assert.ok(names.includes(n), a.session + ' lacks ' + n);
    assert.equal(new Set(names).size, names.length, 'names are distinct');
  }
});

const logFor = a => a.log.map(id => sessionRecord(sessions.find(s => s.id === id)));
const sessionOf = (a, records) => records.find(r => r.id === a.session);

for (const a of analyses) {
  test('analysis ' + a.session + ': the good answer is accepted whole', () => {
    const records = logFor(a);
    const result = acceptAnalysis(a.good, sessionOf(a, records), records);
    assert.deepEqual(result, { finding: { session: a.session, ...a.good } });
  });

  test('analysis ' + a.session + ': every quote of the good answer is a planted line of that weakness', () => {
    for (const w of a.good.weaknesses) {
      for (const q of w.quotes) {
        const planted = sessions.find(s => s.id === q.session).planted.find(p => p.key === w.key);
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
      assert.deepEqual(result.rejected, bad.expect.rejected, 'rejections');
      assert.equal(Boolean(result.finding), bad.expect.has_finding, 'has a finding');
      assert.deepEqual(result.finding ? result.finding.weaknesses.map(w => w.key) : [], bad.expect.kept_weaknesses, 'weaknesses kept');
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
    const { instruction, schema } = analysisRequest(sessionRecord(s), view([], '2026-11-30T00:00:00.000Z', UTC));
    s.lines.forEach((l, i) => assert.ok(instruction.includes((i + 1) + '. ' + (l.who === 'student' ? 'STUDENT' : 'TEACHER') + ': ' + l.text), s.id + ' line ' + (i + 1)));
    assert.ok(instruction.includes(scales[s.language].join(', ')));
    assert.ok(instruction.includes('Session id: ' + s.id));
    assert.deepEqual(schema.required, ['level', 'strengths', 'weaknesses', 'words']);
  }
});

test('analysisRequest: tells the model what is already known, for that language only', () => {
  const records = fixtureLog();
  const talk = sessionRecord(sessions.find(s => s.id === 'en-standup'));
  const { instruction } = analysisRequest(talk, view(records, '2026-11-30T00:00:00.000Z', UTC));
  assert.ok(instruction.includes('past_tense_dropped'));
  assert.ok(!instruction.includes('measure_word'));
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
});

test('a made finding of a fixture talk round-trips through the log', () => {
  const records = fixtureLog();
  const finding = records.find(r => r.id === 'finding-en-intro');
  assert.equal(finding.weaknesses.length, 4);
  assert.ok(make('objection', { finding: finding.id, what: 'I do not think so' }, { device: 'phone', now: NOW, id: 'obj-1' }));
});
