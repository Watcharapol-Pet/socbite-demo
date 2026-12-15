// จับเวลาคิดของแต่ละคำตอบ เพื่อดูว่านักเรียนอ่านจริงหรือกดผ่าน
// think = เวลาคิด (ไม่นับช่วงที่สลับไปแอปอื่น) · read = เวลาอ่านเฉลยก่อนกดต่อ · away = เวลาที่สลับออกไป · fast = เร็วเกินกว่าจะอ่านทัน
let hiddenMs = 0;
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = performance.now();
  else if (hiddenAt != null) { hiddenMs += performance.now() - hiddenAt; hiddenAt = null; }
});
// เวลาที่หน้าจอเปิดอยู่จริง
const seen = () => (hiddenAt ?? performance.now()) - hiddenMs;

// เกณฑ์เริ่มต้น: เร็วกว่าราว 1 ใน 3 ของเวลาอ่านปกติ (25 มิลลิวินาทีต่อตัวอักษร) อยู่ในช่วง 0.8–4 วินาที
// ค่าดิบ think และ chars ถูกเก็บไว้ด้วย เมื่อมีข้อมูลทั้งห้องแล้วปรับเกณฑ์ใหม่ย้อนหลังได้
const tooFast = (think, chars) => think < Math.min(4000, Math.max(800, chars * 25));

export function timer() {
  let from = seen();
  let hiddenFrom = hiddenMs;
  let last = null;      // เวลาที่ตอบครั้งก่อน
  let read = null;
  let chars = 0;
  return {
    // โจทย์ใหม่ขึ้นแล้ว เริ่มนับเวลาคิด · text = ข้อความที่ต้องอ่านก่อนตอบ
    ready(text = '') {
      if (last != null) read = Math.round(seen() - last);
      from = seen();
      chars = text.length;
    },
    answer() {
      const now = seen();
      const think = Math.round(now - from);
      const out = { think, chars, away: Math.round(hiddenMs - hiddenFrom), fast: tooFast(think, chars) };
      if (read != null) out.read = read;
      from = last = now;
      hiddenFrom = hiddenMs;
      read = null;
      chars = 0;
      return out;
    },
  };
}
