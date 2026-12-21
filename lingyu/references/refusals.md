# What to do when a tool refuses

The door answers a refusal as {ok:false, refused:[{path, why}]} and, to you, adds `next`: the line below for
each `why`. A `why` is a code, not a sentence for the student: say what happened in your own words, in
the language they read easily, and only when it matters to them. Format of each line: `- code: what to do`.

## Quotes, tips and the analysis (Finding)

- not_json: what you sent was not one JSON object (a stray quote or comma is enough). Send the JSON only, no words before or after it, check every quote and comma, and call the same tool again.
- answer_not_an_object: the reply must be one JSON object. Send it again in the shape Analyse gave.
- language_has_no_scale: this language has no level scale yet. Tell the student plainly you cannot judge it, and stop.
- level_bad_shape: level must be an object with low and high. Fix it and call Finding again.
- level_off_scale: low and high must be levels from the scale Analyse listed. Use exactly those names.
- level_reversed: low is above high. Swap them.
- level_too_wide: low and high are more than two steps apart. Narrow the range to what the talk shows.
- strengths_bad_shape: strengths must be a list of short texts. Fix it.
- weaknesses_bad_shape: weaknesses must be a list. Fix it.
- words_bad_shape: words must be a list. Fix it.
- tips_bad_shape: tips must be a list of {text, better}, or left out. Fix it.
- weakness_bad_shape: a weak point needs a key, a list of quotes, and for the key other a label. Fix that entry.
- unknown_key: that key is not in the list Analyse gave. Choose a listed key, or use other with a label.
- weakness_duplicate_key: one key twice. Merge the quotes into one entry.
- weakness_too_few_quotes: a mistake needs two quotes and a habit needs three, from different lines, after the bad ones are dropped. Add real quotes or drop the weak point.
- quote_bad_shape: a quote needs a text. Fix it.
- quote_not_said: the student never said that. Copy their words exactly from the lines you were given, or drop the quote.
- quote_teacher_line: that was your line, not the student's. Quote only STUDENT lines.
- no_correction: better is missing or the same as text. Give the corrected sentence (a mistake), a fuller way (a habit) or the more standard form (a tip).
- quote_wrong_language: that line is not in the language of the talk (a Chinese line in an English talk, or the other way round). Quote lines written in the talk's language, or drop it.
- spoken_not_verbatim: that line is marked [transcribed]: a speech recogniser wrote it (a voice service, or a device's own) and may have fixed the student's grammar, so it cannot show a mistake. Quote the mistake from a line without the mark, use the line for a habit or a tip, or drop the quote.
- quote_drill_answer: that line is marked [drill]: the teacher asked no question there, or gave the very words, so it answers a drill and is not the student's own speech. It cannot be the quote of a habit. Quote a habit from a line without the mark, use the line for a mistake, a tip or a word, or drop the quote.
- quote_other_weakness: that sentence is already the evidence of another weak point in this answer. A sentence supports one weak point; use another sentence for this one, or drop it.
- aim_result_bad_shape: aim_result must be {result, line?} with a result from the list Analyse gave and line a whole number. It was left out of the finding; the rest stands.
- aim_result_no_aim: this talk had no aim, so there is no result to give. It was left out.
- aim_result_line_not_student: line must be a STUDENT line of this talk. The aim's result was left out; say it in the chat only as your own impression.
- aim_met_not_checkable: met for an aim that practises a mistake needs a STUDENT line, not marked [transcribed], where they said it right. The result was written as not_checkable; do not tell the student the aim was met.
- homework_given_bad_shape: homework_given must be a list of {task, line} with a short task and a line number. That item was left out.
- homework_line_not_teacher: the line that gave the homework must be YOUR line of this talk. That item was left out.
- homework_line_duplicate: one task to a teacher line. The second item for that line was left out.
- homework_too_many: at most three homework items. The rest were left out.
- homework_replaces_unknown: replaces must be the id of an open item from the request. The task stands without it.
- homework_mark_bad_shape: a mark is {of, state, line} with state done or not_done. That mark was left out.
- homework_mark_unknown_item: of must be the id of an open item of an EARLIER talk, as the request listed it. That mark was left out.
- homework_mark_line_not_student: a mark's line must be a STUDENT line of this talk. That mark was left out.
- homework_mark_duplicate: one mark to an item. The second was left out.
- mood_note_bad_shape: mood_note must be a short text. It was left out.
- criteria_not_declared: this lesson's request listed no criteria, so there is no card to give. It was left out.
- criteria_bad_shape: criteria must be a list of {criterion, level, text}. It was left out.
- criterion_bad_shape: a criterion is {criterion, level, text} with a key, a level word from the list and one sentence the student said. That one was left out.
- criterion_unknown: criterion must be a key from the request's list. That one was left out.
- criterion_needs_sound: that criterion needs the sound of the voice, which the words do not carry. Leave it out; the code marks it not assessed.
- criterion_level_not_given: not_assessed is written by the code, never by you. That one was left out.
- criterion_duplicate: one level to a criterion. The second was left out.
- weakness_not_in_this_talk: every quote of that weak point is from an earlier talk. Add at least one quote from the talk you are judging, or drop the weak point.
- say_quote_not_said: your paragraph puts in quotation marks a sentence the student never said and that is not a better of a part this answer KEPT (the refusal names it in `span`; a part listed beside it was dropped, so its better is gone too). Quote only what they said, or a better of a kept part; for anything else, write it without quotation marks.
- quote_duplicate: that line or sentence is already used. Inside one weak point a line counts once, and a habit's quotes must be different sentences; a sentence that is a weak point's quote is not also a tip (another sentence of the same line may be), and a tip is given once. Remove the repeat.
- word_bad_shape: a word needs text, meaning and a line number, and must be short. Fix it or drop it.
- word_not_in_line: that word is not in that line as written. Copy it exactly as spoken, with the right line number.
- word_duplicate: the same word twice. Keep one.
- strength_bad_shape: a strength must be a short text. Fix it.

## Finding, Analyse and tries

- unknown_part: that talk has no such part. Use part 1 to `parts` as the last reply said.
- say_too_long: your paragraph is too long for the card. Write two to four sentences and call Finding again; no try was spent.
- reply_too_large: the answer could not be made small enough to read. Tell the student something is wrong with their record and stop.
- unknown_session: that session id does not exist. Take the first id of `unanalysed` from Look.
- analyse_first: call Analyse for that session before Finding.
- tries_spent: both tries are used. Do not call Finding again; tell the student the review did not finish and that Retry is on the page.

## Fact and Look

- unknown_fact_key: that key is not one you may keep. Use one of the keys Look lists.
- too_long: a fact is your short note, not a transcript. Make it a few words.
- missing: a required argument was empty. Give every argument the tool asks for.

## Plan

- plan_bad_shape: the plan must be one JSON object with minutes_per_day, days_per_week, focus (keys), week (days with items) and why. Fix the shape.
- invalid_fields: some field has the wrong kind of value. Check minutes (numbers), days 1 to 7 once each, focus keys as lower-case ids, item kind, label and minutes.
- plan_day_over_minutes: a day holds more minutes than minutes_per_day. Cut the day or raise the daily number, whichever matches what the student said.
- plan_too_many_days: more days carry items than days_per_week. Take items out of a day or raise the number of days.

## The page's own steps (you do not take them, so say nothing about the code)

- unknown_language: the page asked for a language that is not available. Nothing for you to do.
- unknown_scene: the page asked for a scene that is not available. Nothing for you to do.
- unknown_track: the page asked for a course track that is not available. Nothing for you to do.
- not_lingyu_session: the chat is not a Lingyu chat. Nothing for you to do.
- chat_other_save: the chat belongs to another save than this call. Nothing for you to do.
- talk_open: a talk is already open. Nothing for you to do.
- no_open_talk: no talk is open. Nothing for you to do.
- transcript_gone: the chat the talk came from is gone, so nothing could be kept. Say so plainly if they ask.
- talk_live: the talk is not quiet yet. Nothing for you to do.
- unknown_mode: the page asked for a kind of talk that does not exist. Nothing for you to do.
- talk_typed: the page sent a spoken line, or what a voice service used, to a typed talk. Nothing for you to do.
- bad_usage: the page sent what a voice service used in a shape that is not allowed, so the talk was not ended. Nothing for you to do.
- unknown_who: the page sent a spoken line without saying who said it. Nothing for you to do.
- unknown_source: the page sent a spoken line without saying how it was heard. Nothing for you to do.
- line_too_long: the page sent a spoken line too long to be one turn. Nothing for you to do.
- too_short: the talk was too short to learn anything from, so nothing was kept. Offer to talk a little longer next time.
- unknown_plan: that plan does not exist. Nothing for you to do.
- already_agreed: the plan is already agreed. Nothing for you to do.
- not_the_proposal: that is not the plan being proposed now. Nothing for you to do.
- unknown_finding: that finding does not exist. Nothing for you to do.
- unknown_target: the page named a part that cannot be doubted. Nothing for you to do.

## The door itself

- not_an_object: the app's own record was malformed. Nothing you can fix; tell the student something went wrong and nothing was kept.
- bad_id: the app's own record was malformed. Nothing you can fix; tell the student something went wrong and nothing was kept.
- bad_device: the app's own record was malformed. Nothing you can fix; tell the student something went wrong and nothing was kept.
- bad_time: the app's own record was malformed. Nothing you can fix; tell the student something went wrong and nothing was kept.
- unknown_kind: the app's own record was malformed. Nothing you can fix; tell the student something went wrong and nothing was kept.

- unknown_verb: no such tool. Use only your own tools: Look, Fact, Analyse, Finding, Plan.
- page_only: that tool belongs to the page, not to you. Do not call it.
- bad_position: a position or a log id was not a whole number or a plain id. That tool belongs to the page, not to you. Nothing for you to do.
- bad_for: the door was called wrongly. Nothing you can fix; tell the student something is wrong with the app.
- bad_save: the scratch folder name is not allowed. Nothing you can fix.
- busy: another call is using the records. Wait a moment and call again, once.
- error: the door failed. Tell the student something went wrong and nothing was kept, and try once more.
- no_runtime: this device has no JavaScript runtime for the app. Tell the student the app cannot work yet.

## Word review

- unknown_word: that word is no longer on record.
- not_due: that word is not due for review.
- unknown_answer: the answer must be knew, forgot or done.

## The parts of a talk

- too_soon: a free talk is for a student you know; meet them, or review their first talk, first.
- unknown_part_of_talk: a talk goes on as `lesson` or `free_talk`.
- already_so: the talk is that already.
- lesson_taken: this talk has had its lesson.
