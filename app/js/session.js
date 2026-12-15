import { load, save } from './store.js';
import { isTrial } from './teacher.js';

// รูปแบบข้อมูลเหตุการณ์ เพิ่มเลขเมื่อความหมายของช่องเปลี่ยน จะได้ไม่ปนกันตอนวิเคราะห์
const DATA_VERSION = 2;

// ความคืบหน้าและคำตอบของบทเรียนนี้ บันทึกลงเครื่องทุกครั้งที่เปลี่ยน (sync.js ส่งขึ้นชีตของครู)
// round = เรียนรอบที่เท่าไร · step = ขั้นที่ไปถึงไกลสุดในรอบนี้ · finished = ประเมินตัวเองของรอบนี้แล้ว
const blank = () => ({ round: 1, step: 0, finished: false, clip: { passed: [], at: 0 }, quizAt: 0, confidence: null, medalAt: null, xp: {}, cards: [], events: [] });

export function createSession(lesson, onXp) {
  const s = { ...blank(), ...(lesson.previewClock?{}:load(lesson.ep)) };
  const keep = () => !lesson.previewClock && save(lesson.ep, s);
  const total = () => Object.values(s.xp).reduce((a, b) => a + b, 0);
  const answers = (q) => s.events.filter((e) => e.type === 'answer' && e.q === q);
  const thisRound = (q) => answers(q).filter((e) => e.round === s.round);

  return {
    state: s,
    keep,
    get xp() { return total(); },
    get started() { return s.step > 0; },
    log(type, detail = {}) {
      s.events.push({ at: new Date().toISOString(), ep: lesson.ep, round: s.round, v: DATA_VERSION, ...(isTrial && { trial: true }), type, ...detail });
      keep();
    },
    // เปิดแอปใหม่กลางข้อแล้วยังนับครั้งต่อจากเดิม และไม่ได้ XP เต็มถ้าเคยตอบผิด
    attempts: (q) => thisRound(q).length,
    solved: (q) => thisRound(q).some((e) => e.correct !== false),
    missed: (q) => answers(q).some((e) => e.correct === false),
    reach(step) { s.step = Math.max(s.step, step); keep(); },
    // เริ่มรอบใหม่: XP การ์ด เหรียญ และคำตอบเดิมยังอยู่
    restart() {
      Object.assign(s, { round: s.round + 1, step: 0, finished: false, clip: blank().clip, quizAt: 0, confidence: null });
      keep();
    },
    finish(level) {
      Object.assign(s, { confidence: level, finished: true, medalAt: s.medalAt ?? new Date().toISOString() });
      keep();
    },
    hasCard: (id) => s.cards.includes(id),
    // เก็บหรือเอาการ์ดออก คืนค่าว่าตอนนี้เก็บอยู่ไหม
    toggleCard(id) {
      const had = s.cards.includes(id);
      s.cards = had ? s.cards.filter((c) => c !== id) : [...s.cards, id];
      keep();
      return !had;
    },
    // แต่ละข้อให้ XP ครั้งเดียว เรียนซ้ำไม่ได้เพิ่ม
    award(id, amount) {
      if (id in s.xp) return 0;
      s.xp[id] = amount;
      keep();
      onXp(total());
      return amount;
    },
  };
}
