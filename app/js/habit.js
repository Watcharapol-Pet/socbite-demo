// อ่านพฤติกรรมการเรียนเป็นสัญญาณให้ครู ไม่ใช่คะแนนและไม่ใช่คำตัดสิน · เกณฑ์ทั้งหมดอยู่ที่นี่ ปรับได้โดยไม่ต้องแก้หลังบ้าน
const sum = (list, k) => list.reduce((n, e) => n + (e[k] || 0), 0);
const rate = (e) => e.c / e.n;

// ความมั่นใจเทียบกับควิซที่ทำได้โดยไม่ผิดเลย: over มั่นใจสูงกว่าผล · under ทำได้ดีกว่าที่คิด · fit ใกล้เคียงกัน
export const judge = (e) => (!e.lv || e.n < 3 ? null : e.lv >= 4 && rate(e) < 0.5 ? 'over' : e.lv <= 2 && rate(e) >= 0.8 ? 'under' : 'fit');

// เหตุผลที่ควรคุยกับนักเรียนคนนี้ ดูจาก 3 คลิปล่าสุด (s.habit) · idle = หายไปเกิน 7 วัน
export function reasons(s, idle) {
  const last = s.habit ?? [];
  const out = [];
  const fast = sum(last, 'f');
  const miss = sum(last, 'fw');
  if (fast >= 5 && miss / fast >= 0.4) out.push({ k: 'guess', name: 'อาจกดเดา', why: `ตอบเร็วเกินกว่าจะอ่านทัน ${fast} ครั้ง ผิด ${miss} ครั้ง` });
  const told = sum(last, 'g');
  if (told && out.length) out[0].why += ` · แอปเตือนแล้ว ${told} ครั้ง${sum(last, 'b') ? ` หลังเตือนดีขึ้น ${sum(last, 'b')} ครั้ง` : ' ยังไม่ดีขึ้น'}`;
  const stuck = sum(last, 's');
  if (stuck >= 2) out.push({ k: 'stuck', name: 'ติดหลายข้อ', why: `ผิดข้อเดิม 3 ครั้งขึ้นไป อยู่ ${stuck} ข้อ` });
  const over = last.filter((e) => judge(e) === 'over').length;
  if (over >= 2) out.push({ k: 'over', name: 'มั่นใจเกินผลจริง', why: `ให้ความมั่นใจสูง แต่ควิซผิดเกินครึ่ง ${over} คลิป` });
  if (idle) out.push({ k: 'idle', name: 'หายไปเกิน 7 วัน', why: 'ยังเรียนไม่ครบ และไม่ได้เข้าเรียนเกิน 7 วัน' });
  return out;
}

// สรุปการกำกับตนเองของหนึ่งคน จากข้อมูลทุกคลิป
export function selfStudy(habit) {
  const all = Object.values(habit.e);
  const days = Object.keys(habit.d);
  const week = (d) => Math.floor((Date.parse(d) / 864e5 + 3) / 7);   // สัปดาห์เริ่มวันจันทร์
  const seen = new Set(days.map(week));
  const marks = all.map(judge).filter(Boolean);
  return {
    days: days.length, weeks: seen.size, span: days.length ? Math.max(...seen) - Math.min(...seen) + 1 : 0,
    wrong: sum(all, 'w'), back: Math.min(sum(all, 'r'), sum(all, 'w')),
    told: sum(all, 'g'), better: Math.min(sum(all, 'b'), sum(all, 'g')),
    judged: marks.length, fit: marks.filter((m) => m === 'fit').length, over: marks.filter((m) => m === 'over').length, under: marks.filter((m) => m === 'under').length,
  };
}
