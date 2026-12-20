// ทบทวนก่อนเรียน (แผน V2.2 ข้อตกลงที่ครูอนุมัติ) · ข้อที่ย้ายออกจากควิซเก็บไว้ในช่อง review ของบทต้นทาง พร้อม before = ตอนที่ให้ทบทวนก่อน
// ไม่นับคะแนน ไม่ให้ XP ไม่ผูกกับการปลดล็อก · ข้ามได้ทุกขั้น · ตอบผิดดูคำอธิบายแล้วเรียนต่อได้ทันที · ขึ้นครั้งเดียวต่อบท (state.recapSeen)
import { loadLesson } from './content.js';
import { load } from './store.js';

// เงื่อนไขพิเศษรายตอน (ตอนอื่นที่มีข้อ before ตรงกัน ทบทวนทุกข้อ)
// pickMissed = เลือกหนึ่งข้อที่นักเรียนเคยตอบผิดในบทต้นทาง ไม่มีข้อที่เคยผิด = ไม่ต้องทบทวน (ก่อน EP.14)
// ifMissed  = ทบทวนเฉพาะคนที่เคยตอบผิดข้อเหล่านี้ (ก่อน EP.15: ยังสับสนเรื่องเงินฝืดจาก EP.14)
const RULES = {
  14: { pickMissed: true },
  15: { ifMissed: { ep: '14', q: ['ep14-z1', 'ep14-z4', 'ep14-z7', 'ep14-s2-q1'] } },
};

const missedIn = (ep, ids) => (load(ep)?.events ?? []).some((e) => e.type === 'answer' && ids.includes(e.q) && e.correct === false);

// ข้อทบทวนของตอนนี้ ตามลำดับบทต้นทาง · อ่านเฉพาะบทก่อนหน้าและบทนี้ (บทต้นทางอยู่ก่อนเสมอ)
export async function recapFor(lesson) {
  const n = Number(lesson.ep);
  const eps = Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));
  const lessons = await Promise.all(eps.map((ep) => (ep === lesson.ep ? lesson : loadLesson(ep).catch(() => null))));
  let items = lessons.filter(Boolean).flatMap((l) => (l.review ?? [])
    .filter((r) => Number(r.before) === n)
    .map((r) => ({ ...r, from: l.ep })));
  const rule = RULES[n];
  if (rule?.pickMissed) items = items.filter((r) => missedIn(r.from, [r.id])).slice(0, 1);
  if (rule?.ifMissed && !missedIn(rule.ifMissed.ep, rule.ifMissed.q)) items = [];
  // ตอบไวที่กำหนดบัตรไว้ (pick) ใช้เฉพาะบัตรเหล่านั้น
  return items.map((r) => (r.pick && r.cards ? { ...r, cards: r.cards.filter((c) => r.pick.includes(c.id)) } : r));
}
