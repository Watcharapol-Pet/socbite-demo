// สรุปความคืบหน้าของทุกคลิปจากข้อมูลในเครื่อง ใช้ในหน้าแรกและหน้าบทเรียน
import { load } from './store.js';
import { withLocks } from './lock.js';

import {L} from './lang.js';
const STAGE = L(['', 'ดูคลิป', 'การ์ดสรุป', 'ควิซฝึก', 'ประเมินตัวเอง'],['','Video','Summary card','Practice quiz','Self-assessment']);
const QUIZ = 5;   // ภารกิจควิซต่อวัน (ข้อ)
const day = (t) => new Date(t).toDateString();

// state: new ยังไม่เริ่ม · going กำลังเรียน · done ได้เหรียญแล้ว (เรียนซ้ำอยู่ก็ยังเป็น done)
function look(clip, s = load(clip.ep)) {
  const events = s?.events ?? [];
  const state = s?.medalAt ? 'done' : s?.step > 0 ? 'going' : 'new';
  const quiz = Object.entries(s?.xp ?? {}).filter(([q]) => /-z\d/.test(q)).map(([, n]) => n);
  const today = (type) => events.filter((e) => e.type === type && day(e.at) === day(Date.now()));
  return {
    ...clip, state, today,
    again: state === 'done' && !s.finished && s.step > 0,    // กำลังเรียนซ้ำ
    seen: !!s && (s.step >= 2 || s.round > 1 || !!s.medalAt || s.cards?.length > 0),   // เคยเปิดการ์ดสรุปแล้ว
    clean: quiz.length > 0 && quiz.every((n) => n >= 10),   // ควิซถูกตั้งแต่ครั้งแรกทุกข้อ
    finished: !!s?.finished,
    stage: STAGE[s?.step ?? 0] ?? '',
    percent: state === 'done' ? 100 : (s?.step ?? 0) * 20,
    xp: Object.values(s?.xp ?? {}).reduce((a, b) => a + b, 0),
    cards: s?.cards?.length ?? 0,
    confidence: s?.confidence ?? null,
    medalAt: s?.medalAt ?? null,
    last: events.at(-1)?.at ?? '',
    viewed: events.filter((e) => e.type === 'card_view').at(-1)?.at ?? '',
  };
}

// สรุปของนักเรียนคนอื่นจากข้อมูลในชีต ใช้ในแดชบอร์ดครู
export function surveyOf(clips, states) {
  const all = clips.map((c) => { const s = states[c.ep]; return look(c, s ? { ...s, medalAt: s.medalAt || (s.finished ? 'จบ' : null) } : null); });
  const sum = (k) => all.reduce((n, c) => n + c[k], 0);
  return { all, done: all.filter((c) => c.state === 'done'), xp: sum('xp'), cards: sum('cards') };
}

export function survey(clips) {
  const all = withLocks(clips.map((c) => look(c)));
  const recent = (list) => [...list].sort((a, b) => b.last.localeCompare(a.last))[0];
  const done = all.filter((c) => c.state === 'done');
  // คลิปที่ควรเรียนต่อ: ที่ค้างไว้ล่าสุด → คลิปแรกที่ยังไม่เริ่ม → ที่เรียนซ้ำค้างไว้
  const current = recent(all.filter((c) => c.state === 'going')) ?? all.find((c) => c.state === 'new') ?? recent(all.filter((c) => c.again)) ?? null;
  // การ์ดที่ควรทบทวน: มั่นใจน้อยก่อน แล้วที่ไม่ได้เปิดนานที่สุด
  const review = done.filter((c) => c.finished)
    .sort((a, b) => (a.confidence ?? 3) - (b.confidence ?? 3) || a.viewed.localeCompare(b.viewed))[0] ?? null;
  return {
    all, done, current, review,
    xp: all.reduce((n, c) => n + c.xp, 0),
    cards: all.reduce((n, c) => n + c.cards, 0),
    missions: missions(all, done, current, review),
  };
}

// ภารกิจวันนี้ 3 อย่าง เริ่มใหม่ทุกวัน
function missions(all, done, current, review) {
  const did = (type) => all.some((c) => c.today(type).length);
  const quizzes = all.reduce((n, c) => n + c.today('quiz_done').length, 0);
  const next = current ?? review;
  const go = next && (next.needs === 'pre' ? '?exam=pre' : `?ep=${next.ep}`);
  const before = done.some((c) => day(c.medalAt) !== day(Date.now()));   // เคยเรียนจบก่อนวันนี้ จึงมีการ์ดให้ทบทวน
  const reviewed = all.some((c) => c.medalAt && c.today('card_view').some((e) => e.at > c.medalAt));
  return [
    { text: 'ดูคลิปและตอบคำถามจนจบ 1 คลิป', done: did('clip_done'), go },
    { text: `ทำควิซฝึก ${QUIZ} ข้อ`, done: quizzes >= QUIZ, count: `${Math.min(quizzes, QUIZ)}/${QUIZ}`, go },
    before && review
      ? { text: `ทบทวนการ์ดสรุป EP.${review.ep}`, done: reviewed, go: `./#card-${review.ep}` }
      : { text: 'รับเหรียญ 1 เหรียญ', done: done.some((c) => day(c.medalAt) === day(Date.now())), go },
  ];
}
