// phone/entry.mjs — the door the phone calls: scripts/lesson.mjs, unchanged, behind a global `Lingyu`
// (tools/phone-bundle.mjs bundles this file with the lesson and what the skill ships beside its code).
// Every function takes and answers JSON text, so a host that only moves strings (flutter_js) can call it.
//
//   Lingyu.open(stateJson)                  once, and again whenever the host's own copy was lost: the state the host keeps,
//                                           { log: "<log.jsonl's text>", openTalk, tries, guided, sync } (all but log optional);
//                                           answers { records, lines }. The state stays in memory: a call does not send it again.
//   Lingyu.chats(verb, flagsJson, sessionId) which chats' rows the call needs, [{ id }]; the host puts them in the context
//   Lingyu.call(verb, flagsJson, ctxJson)   one verb. flags: { for: "ling"|"page", save?, <the verb's arguments> }.
//                                           ctx: { now, device, utcOffsetMinutes, language, sessionId, salt, chats, hearing, identity }
//                                             identity: who Ling is on this device, the host's own soul text; absent → the bundled line
//                                             hearing: "phone", what this device's recogniser is (lesson.mjs env.hearing)
//                                             salt: a few random hex letters the host makes for this call (ids are made from it);
//                                             chats: { <chat id>: { skill: "lingyu", save: "", rows: [the chat's rows] } }, the
//                                             lesson thread in the row shape of messages.jsonl (from_id user|ling, content,
//                                             timestamp, heard).
//                                           answers { reply, changes, fault? }; the host WRITES `changes` (records are one new log
//                                           line; openTalk, tries, guided, sync replace the whole value) and the same changes are
//                                           already applied to the state in memory.
//   Lingyu.validate(recordsJson)            [{ index, id, why }] for each record the core refuses; the host calls it before it
//                                           appends records it did not get from `call`.
//
// Nothing here is a rule: the rules are lesson.mjs, apply.mjs and the core.
import { call as lessonCall, applyChanges, openState, chatRequests, validate as lessonValidate, tailsFrom } from '../../scripts/lesson.mjs';
import shipped from 'lingyu:shipped';

let state = null;

const held = () => {
  if (!state) throw new Error('Lingyu.open has not been called');
  return state;
};

export function open(stateJson) {
  state = openState(JSON.parse(stateJson));
  return JSON.stringify({ records: state.records.length, lines: state.lines.length });
}

export function chats(verb, flagsJson, sessionId) {
  return JSON.stringify(chatRequests(verb, JSON.parse(flagsJson), held(), sessionId).map(r => ({ id: r.id })));
}

export function call(verb, flagsJson, ctxJson) {
  const ctx = JSON.parse(ctxJson);
  const env = { ...ctx, tail: tailsFrom(ctx.salt) };
  const lessonShipped = typeof ctx.identity === 'string' && ctx.identity.length ? { ...shipped, identity: ctx.identity } : shipped;
  const out = lessonCall(verb, JSON.parse(flagsJson), held(), env, lessonShipped);
  state = applyChanges(state, out.changes);
  return JSON.stringify(out);
}

export function validate(recordsJson) {
  return JSON.stringify(lessonValidate(JSON.parse(recordsJson)));
}
