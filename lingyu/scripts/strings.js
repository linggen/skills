// strings.js — the page's own words, in the one language the page is shown in (English or Simplified
// Chinese). Only FIXED SHORT LABELS live here. A sentence the student said, a word, a number, and
// everything Ling wrote come from the door's View and are never put through this file.
//
// The language is read once at start (loadLanguage), before the first render: `?lang=en|zh-Hans` wins
// (a check can see either), then LINGGEN's own setting (door.js asks the engine and hands the tag over), then the browser's. The page asks t(key, params) at render time, never at
// import time. A value is 'text with {name}', { one, other } (picked by params.n === 1), or a function.
// A key missing from zh-Hans shows its en text; tests/strings-parity.test.mjs holds the two together.

export const SUPPORTED = ['en', 'zh-Hans'];
let LANG = 'en';

/// "zh", "zh-CN", "zh-Hans-CN", "zh-TW"… → "zh-Hans"; anything else → "en".
export function normalizeLanguage(tag) {
  const s = String(tag || '').trim().toLowerCase().replace(/_/g, '-');
  return s === 'zh' || s.startsWith('zh-') ? 'zh-Hans' : 'en';
}

export const language = () => LANG;
export function setLanguage(tag) {
  LANG = normalizeLanguage(tag);
  if (typeof document !== 'undefined') document.documentElement.lang = LANG;
  return LANG;
}

/// The Intl locale for dates in the active language.
export const intlLocale = () => (LANG === 'zh-Hans' ? 'zh-CN' : 'en-US');

/// Read the language once. No engine call here (the page reaches the engine only through door.js): `engineTag` is
/// what Linggen's setting said (door.userLanguage), '' when it said nothing. The link's `?lang=` wins, then the
/// engine's setting, then the browser's.
export function loadLanguage(engineTag = '') {
  const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') || '' : '';
  const tag = asked || engineTag || (typeof navigator !== 'undefined' ? navigator.language || '' : '');
  return setLanguage(tag);
}

function fill(text, params) {
  return String(text).replace(/\{(\w+)\}/g, (whole, name) => (params && name in params ? String(params[name]) : whole));
}

function render(value, params) {
  if (typeof value === 'function') return value(params || {});
  if (value && typeof value === 'object') return fill(params && params.n === 1 ? value.one : value.other, params);
  return fill(value, params);
}

export function t(key, params) {
  const table = TABLES[LANG] || TABLES.en;
  const value = key in table ? table[key] : TABLES.en[key];
  return value === undefined ? key : render(value, params);
}

export const has = key => key in TABLES.en;

/// Static chrome in index.html: data-i18n (text), data-i18n-title, data-i18n-aria.
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

// ── Tables ──────────────────────────────────────────────────────────────────────────────────────
const en = {
  'ui.title': 'Lingyu',
  'ui.docTitle': '灵语 · Lingyu',
  'ui.tagline': 'Speak with Ling',
  'tab.today': 'Today',
  'tab.after': 'After class',
  'tab.view': 'Her view',
  'tab.plan': 'Plan',
  'tab.words': 'Words',
  'lang.en': 'English',
  'lang.zh': 'Chinese',
  'scene.first_meeting': 'First meeting',
  'scene.daily_life': 'Daily life',
  'scene.work': 'Work',
  'scene.study': 'Study',
  'day.1': 'Mon', 'day.2': 'Tue', 'day.3': 'Wed', 'day.4': 'Thu', 'day.5': 'Fri', 'day.6': 'Sat', 'day.7': 'Sun',
  'kind.talk': 'Talk',
  'kind.focus': 'Focus',
  'kind.words': 'Words',
  'unit.minutes': { one: '{n} min', other: '{n} min' },
  'count.times': { one: '{n} time', other: '{n} times' },
  'side.new': 'Not started',
  'side.talks': { one: '{n} talk so far', other: '{n} talks so far' },
  'top.view': 'What Ling knows about you',
  'top.view.note': 'Updated after every talk',
  'top.after': 'The talk just now',
  'who.ling': 'Ling',
  'who.you': 'You',
  'menu.open': 'More',
  'nature.mistake': 'Mistake',
  'nature.habit': 'Habit',
  'nature.note.mistake': '', // a mistake needs no note: its better form says it; only a habit is explained
  'nature.note.habit': 'Each line is fine alone; the pattern is the point.',
  'quote.said': 'You said',
  'quote.better.mistake': 'Better',
  'quote.better.habit': 'A fuller way',
  'quote.better.tip': 'More standard',
  'quotes.all': 'Show all {n}',
  'quotes.fewer': 'Show fewer',
  'trend.down': 'Fewer lately',
  'trend.up': 'More lately',
  'trend.same': 'Steady',
  'says.title': 'Ling says',
  'tips.title': 'Fine as said, a more common way',

  // Today and the first meeting
  'today.title': 'Today\'s plan',
  'today.ling': 'Ling suggests',
  'today.go': 'Start today\'s lesson',
  'today.noplan': 'No plan yet.',
  'today.proposed': 'A plan is waiting for you.',
  'today.see': 'See the plan',
  'today.rest': 'Rest day.',
  'today.progress': '{done} of {target} min today',
  'today.week': 'This week',
  'today.week.of': '{done} of {planned} min',
  'today.due': 'Words due',
  'today.due.go': 'Open',
  'today.watch': 'Keep an eye on',
  'today.watch.none': 'No weak point listed yet.',
  'today.weekly': 'Look back at the week with Ling',
  'today.review': 'Weekly look-back',
  'start.language': 'I want to practise',
  'start.scene': 'Scene',
  'start.go': 'Start talking',
  'first.hello': 'Hello, I am Ling.',
  'first.lead': 'Ten minutes of chat, then I share my view and we plan.',
  'first.about': 'About ten minutes',
  'first.hint': 'Type, or hold to speak. No score.',
  'first.start': 'Start talking',
  'heard.title': 'What she heard',
  'heard.pending': 'not yet',
  'fact.studied_for': 'Studied for',
  'fact.job': 'Work',
  'fact.goal': 'Goal',
  'fact.hardest_place': 'Hardest place',
  'fact.exam': 'Exam',
  'fact.native_language': 'First language',
  'fact.exam_date': 'Exam date',
  'fact.correct_when': 'Correct me',
  'talk.live': 'Talking',
  'talk.minutes': '{n} min',
  'talk.lines': { one: '{n} line', other: '{n} lines' },
  'talk.end': 'End the lesson',
  'talk.ending': 'Ending…',
  'talk.thinking': 'Ling is thinking…',
  'talk.you': 'You said:',
  'talk.earlier': 'Earlier',
  'talk.earlier.none': 'Nothing yet.',
  'talk.placeholder': 'Hold the space bar to speak, or type here…',
  'talk.placeholder.type': 'Type here…',
  'talk.note': 'No corrections mid-talk. We look at mistakes after class.',
  'talk.send': 'Send',
  'room.back': 'Back',
  'mic.hold': 'Hold to speak',
  'mic.hold.title': 'Hold this button, or the space bar, and speak.',
  'mic.checking': 'Checking…',
  'mic.listening': 'Listening…',
  'mic.hearing': 'Hearing…',
  'mic.note.nothing': 'Could not hear. Try again.',
  'mic.note.failed': 'Could not send it. Try again.',
  'mic.note.blocked': 'The microphone is blocked. Allow it, then try again.',
  'mic.note.allowed': 'Microphone allowed. Hold again to speak.',
  'mic.note.nomic': 'This page cannot use the microphone.',
  'mic.note.cannotHear': 'Cannot hear on this Mac right now.',
  'mic.ask': 'Speaking needs a download.',
  'mic.ask.go': 'Download and turn on',
  'mic.working': 'Getting ready to listen…',
  'mic.turnon': 'Turn on',
  'mic.again': 'Try again',
  'mic.never': 'Speaking is not available on this Mac. You can type.',
  'speak.label': 'Read aloud',
  'speak.plain': 'System voice',
  'speak.no': 'Cannot read aloud on this Mac.',
  'speak.failed': 'Could not check the voice.',

  // After class
  'after.title': 'Remember these',
  'after.none': 'Your class card appears here after a talk.',
  'after.words': 'New words',
  'after.words.added': 'Heard in this talk.',
  'after.next': 'Next',

  // Her judgement
  'judge.none': 'No judgement yet. Talk first.',
  'judge.level': 'Level now',
  'judge.knows': 'What she knows',
  'judge.about': 'About',
  'judge.calibrating': 'Still calibrating',
  'judge.based': { one: 'From {n} talk', other: 'From {n} talks' },
  'judge.lowered': 'You doubted it',
  'judge.doubted': 'Doubted',
  'judge.strengths': 'Already good',
  'judge.weak': 'To work on',
  'weak.since': 'Since {date}',
  'object.wrong': 'I think that is wrong',

  // Plan
  'plan.none': 'No plan yet.',
  'plan.proposed': 'Proposed plan',
  'plan.agreed': 'Your plan',
  'plan.perday': 'min a day',
  'plan.perweek': 'days a week',
  'plan.focus': 'Focus',
  'plan.week': 'The week',
  'plan.rest': 'Rest',
  'plan.agree': 'Agree',
  'plan.change': 'Change',
  'plan.changeHint': 'Tell Ling what to change.',

  // Words
  'words.none': 'No words yet.',
  'words.nonedue': 'None due.',
  'words.all': 'All {n}',
  'words.duen': 'Due {n}',
  'words.due': 'Due',
  'words.box': 'Box {n} of {max}',
  'words.from': 'In your talk',

  // States
  'state.loading': 'Loading…',
  'state.starting': 'Starting…',
  'state.ending': 'Ending…',
  'state.reviewing': 'Reviewing',
  'state.review_failed': 'A review is still waiting.',
  'state.retry': 'Retry',
  'state.dismiss': 'OK',
  'state.objection': 'Noted. Tell Ling what is wrong.',
  'state.turn_failed': 'Ling could not answer.',
  'state.turn_silent': 'Ling did not answer.',
  'state.chat_down': 'The connection to Ling dropped.',
  'state.send_failed': 'That line did not go through.',
  'state.allowance': 'The model allowance is spent.',
  'state.models': 'Choose a model',
  'state.too_short': 'That talk was too short.',
  'state.talk_open': 'A talk is already open.',
  'state.no_open_talk': 'That talk is not the open one.',
  'state.transcript_gone': 'The chat could not be found.',
  'state.busy': 'Busy. Try again.',
  'state.offline': 'Cannot reach the app.',
  'state.no_runtime': 'No JavaScript runtime found.',
  'state.not_lingyu_session': 'This chat is not a Lingyu chat.',
  'state.chat_other_save': 'This chat belongs to another save.',
  'state.other': 'Something went wrong.',
};

const zh = {
  'ui.title': '灵语',
  'ui.docTitle': '灵语 · Lingyu',
  'ui.tagline': '和灵练口语',
  'tab.today': '今天',
  'tab.after': '课后',
  'tab.view': '灵的判断',
  'tab.plan': '计划',
  'tab.words': '生词',
  'lang.en': '英语',
  'lang.zh': '中文',
  'scene.first_meeting': '第一次见面',
  'scene.daily_life': '日常生活',
  'scene.work': '工作',
  'scene.study': '学习',
  'day.1': '一', 'day.2': '二', 'day.3': '三', 'day.4': '四', 'day.5': '五', 'day.6': '六', 'day.7': '日',
  'kind.talk': '聊天',
  'kind.focus': '重点',
  'kind.words': '生词',
  'unit.minutes': { one: '{n} 分钟', other: '{n} 分钟' },
  'count.times': { one: '出现 {n} 次', other: '出现 {n} 次' },
  'side.new': '还没开始',
  'side.talks': { one: '聊过 {n} 次', other: '聊过 {n} 次' },
  'top.view': '灵对你的了解',
  'top.view.note': '每聊一次更新一次',
  'top.after': '刚才这堂课',
  'who.ling': '灵',
  'who.you': '你',
  'menu.open': '更多',
  'nature.mistake': '错误',
  'nature.habit': '习惯',
  'nature.note.mistake': '',
  'nature.note.habit': '每一句单独都没错，问题在于总是这样。',
  'quote.said': '你说的',
  'quote.better.mistake': '更好的说法',
  'quote.better.habit': '更完整的说法',
  'quote.better.tip': '更地道的说法',
  'quotes.all': '看全部 {n} 句',
  'quotes.fewer': '收起',
  'trend.down': '最近变少了',
  'trend.up': '最近变多了',
  'trend.same': '没有变化',
  'says.title': '灵说',
  'tips.title': '没错，但有更地道的说法',

  'today.title': '今天的计划',
  'today.ling': '灵的提议',
  'today.go': '开始今天的课',
  'today.noplan': '还没有计划。',
  'today.proposed': '有一份计划等你决定。',
  'today.see': '看计划',
  'today.rest': '今天休息。',
  'today.progress': '今天 {done} / {target} 分钟',
  'today.week': '本周',
  'today.week.of': '{done} / {planned} 分钟',
  'today.due': '到期的词',
  'today.due.go': '打开',
  'today.watch': '要留意的',
  'today.watch.none': '还没有列出要留意的。',
  'today.weekly': '和灵一起回顾这一周',
  'today.review': '每周回顾',
  'start.language': '我想练',
  'start.scene': '场景',
  'start.go': '开始聊',
  'first.hello': '你好，我是灵。',
  'first.lead': '先聊十分钟。聊完我说说判断，再一起定计划。',
  'first.about': '大约十分钟',
  'first.hint': '打字或者按住说话都可以。不计分。',
  'first.start': '开始聊',
  'heard.title': '她听到的',
  'heard.pending': '还没问到',
  'fact.studied_for': '学了多久',
  'fact.job': '工作',
  'fact.goal': '目标',
  'fact.hardest_place': '最难的场合',
  'fact.exam': '考试',
  'fact.native_language': '母语',
  'fact.exam_date': '考试日期',
  'fact.correct_when': '何时纠正',
  'talk.live': '聊天中',
  'talk.minutes': '{n} 分钟',
  'talk.lines': { one: '{n} 句', other: '{n} 句' },
  'talk.end': '结束这堂课',
  'talk.ending': '正在结束…',
  'talk.thinking': '灵在想…',
  'talk.you': '你刚才说：',
  'talk.earlier': '前面几句',
  'talk.earlier.none': '还没有。',
  'talk.placeholder': '按住空格说话，或者在这里打字…',
  'talk.placeholder.type': '在这里打字…',
  'talk.note': '她不会在你说话时打断你纠错。错的地方课后一起看。',
  'talk.send': '发送',
  'room.back': '返回',
  'mic.hold': '按住说话',
  'mic.hold.title': '按住这个按钮或空格键，然后说话。',
  'mic.checking': '正在检查…',
  'mic.listening': '正在听…',
  'mic.hearing': '正在听清…',
  'mic.note.nothing': '没听清，请再试一次。',
  'mic.note.failed': '没能发出去，请再试一次。',
  'mic.note.blocked': '麦克风被禁用了。请允许后再试。',
  'mic.note.allowed': '已允许麦克风。请再按住说话。',
  'mic.note.nomic': '这个页面不能使用麦克风。',
  'mic.note.cannotHear': '这台 Mac 现在听不了。',
  'mic.ask': '说话需要先下载。',
  'mic.ask.go': '下载并开启',
  'mic.working': '正在准备听…',
  'mic.turnon': '开启',
  'mic.again': '再试一次',
  'mic.never': '这台 Mac 不能说话。你可以打字。',
  'speak.label': '读出来',
  'speak.plain': '系统语音',
  'speak.no': '这台 Mac 不能朗读。',
  'speak.failed': '无法检查语音。',

  'after.title': '这次记住这几件',
  'after.none': '聊完之后，课后卡会出现在这里。',
  'after.words': '新词',
  'after.words.added': '这次聊天里听到的。',
  'after.next': '下一步',

  'judge.none': '灵还没有判断。先聊一聊。',
  'judge.level': '目前的水平',
  'judge.knows': '她知道的',
  'judge.about': '大约',
  'judge.calibrating': '还在校准',
  'judge.based': { one: '来自 {n} 次聊天', other: '来自 {n} 次聊天' },
  'judge.lowered': '你提过异议',
  'judge.doubted': '有异议',
  'judge.strengths': '已经不错的',
  'judge.weak': '要重点练的',
  'weak.since': '自 {date} 起',
  'object.wrong': '我觉得判断不对',

  'plan.none': '还没有计划。',
  'plan.proposed': '灵提的计划',
  'plan.agreed': '你的计划',
  'plan.perday': '分钟 / 天',
  'plan.perweek': '天 / 周',
  'plan.focus': '重点',
  'plan.week': '这一周',
  'plan.rest': '休息',
  'plan.agree': '就这么练',
  'plan.change': '改一改',
  'plan.changeHint': '告诉灵要改什么。',

  'words.none': '还没有生词。',
  'words.nonedue': '没有到期的词。',
  'words.all': '全部 {n}',
  'words.duen': '到期 {n}',
  'words.due': '到期',
  'words.box': '第 {n} 档，共 {max} 档',
  'words.from': '出自聊天',

  'state.loading': '正在加载…',
  'state.starting': '正在开始…',
  'state.ending': '正在结束…',
  'state.reviewing': '复盘中',
  'state.review_failed': '还有一次复盘在等。',
  'state.retry': '重试',
  'state.dismiss': '好',
  'state.objection': '已记下。告诉灵哪里不对。',
  'state.turn_failed': '灵没能回答。',
  'state.turn_silent': '灵没有回答。',
  'state.chat_down': '和灵的连接断了。',
  'state.send_failed': '这一句没有发出去。',
  'state.allowance': '模型额度用完了。',
  'state.models': '选择模型',
  'state.too_short': '这次聊得太短。',
  'state.talk_open': '已经有一场聊天在进行。',
  'state.no_open_talk': '这不是正在进行的那场聊天。',
  'state.transcript_gone': '找不到这个聊天。',
  'state.busy': '正忙，请再试一次。',
  'state.offline': '连不上应用。',
  'state.no_runtime': '找不到 JavaScript 运行环境。',
  'state.not_lingyu_session': '这个聊天不是灵语的聊天。',
  'state.chat_other_save': '这个聊天属于另一个存档。',
  'state.other': '出了点问题。',
};

// Weak-point names: one per taught language and declared key (weaknesses.mjs). `word_order` is declared
// for English and for Chinese with different meanings, so the key carries the taught language. A test
// holds this list to weaknessKinds, so a new kind cannot ship without both names.
Object.assign(en, {
  'weakness.en.past_tense_dropped': 'Past events told in the present tense',
  'weakness.en.present_perfect_misuse': 'Present perfect with a finished time',
  'weakness.en.third_person_s': 'Missing -s after he, she, it or one person',
  'weakness.en.plural_s': 'Plural noun without -s, or a wrong plural',
  'weakness.en.missing_article': 'Article (a, an, the) left out or wrong',
  'weakness.en.wrong_preposition': 'Wrong preposition, or one not needed',
  'weakness.en.word_choice': 'A word that does not fit',
  'weakness.en.word_order': 'Word order English does not use',
  'weakness.en.missing_subject_or_verb': 'Subject or verb left out',
  'weakness.en.repeated_vocabulary': 'The same simple word again and again',
  'weakness.en.short_answers': 'Answers too short to carry the talk',
  'weakness.zh.word_order': 'Time, place or duration in the wrong order',
  'weakness.zh.measure_word': 'Wrong measure word',
  'weakness.zh.le_misuse': '了 where it does not belong',
  'weakness.zh.bu_mei_confusion': '不 and 没 mixed up',
  'weakness.zh.word_choice': 'A word that does not fit',
  'weakness.zh.extra_or_missing_word': 'A word not needed, or one left out',
  'weakness.zh.repeated_vocabulary': 'The same simple word again and again',
  'weakness.zh.short_answers': 'Answers too short to carry the talk',
});
Object.assign(zh, {
  'weakness.en.past_tense_dropped': '讲过去的事却用了现在时',
  'weakness.en.present_perfect_misuse': '已过去的时间却用了现在完成时',
  'weakness.en.third_person_s': '他、她、它或单数主语后的动词漏了 -s',
  'weakness.en.plural_s': '复数名词漏了 -s，或复数形式不对',
  'weakness.en.missing_article': '冠词（a、an、the）漏了或用错',
  'weakness.en.wrong_preposition': '介词用错，或多余',
  'weakness.en.word_choice': '用词不合适',
  'weakness.en.word_order': '词序不是英语的习惯',
  'weakness.en.missing_subject_or_verb': '句子缺了主语或动词',
  'weakness.en.repeated_vocabulary': '总是用同一个简单的词',
  'weakness.en.short_answers': '回答太短，撑不起对话',
  'weakness.zh.word_order': '时间、地点、时长的位置不对',
  'weakness.zh.measure_word': '量词用错',
  'weakness.zh.le_misuse': '不该用“了”的地方用了“了”',
  'weakness.zh.bu_mei_confusion': '“不”和“没”混用',
  'weakness.zh.word_choice': '用词不合适',
  'weakness.zh.extra_or_missing_word': '多了不需要的词，或漏了该有的词',
  'weakness.zh.repeated_vocabulary': '总是用同一个简单的词',
  'weakness.zh.short_answers': '回答太短，撑不起对话',
});

export const TABLES = { en, 'zh-Hans': zh };
