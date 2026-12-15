// เตือนนักเรียนให้ปรับพฤติกรรมระหว่างเรียน: กดเดา → ชวนช้าลง · ติดข้อเดิม → ชวนดูการ์ดสรุป · ดีขึ้น → ชม
// ไม่ใช้กับแบบทดสอบก่อนเรียนและหลังเรียน และไม่มีผลต่อคะแนนหรือ XP
import { h, icon } from './ui.js';
import { feedback } from './screens/feedback.js';
import { memo, saveButton } from './screens/card.js';
import { cardReader } from './screens/card-reader.js';
import { play } from './sound.js';

const LOOK = 6;        // ดูคำตอบล่าสุดกี่ครั้ง
const GUESS = 3;       // เร็วเกินอ่านทันและผิด กี่ครั้งจึงเตือน
const BETTER = 5;      // หลังเตือน ตอบแบบไม่รีบติดกันกี่ครั้งจึงชม
const STUCK = 4;       // ผิดในข้อเดียวกันกี่ครั้งจึงชวนดูการ์ด
const MOST = 2;        // เตือนแต่ละเรื่องไม่เกินกี่ครั้งต่อรอบ

const all = new WeakMap();
export function coachOf(lesson, session) {
  if (!all.has(session)) all.set(session, create(lesson, session));
  return all.get(session);
}

function create(lesson, session) {
  let last = [];
  let calm = null;     // นับหลังเตือน · null = ยังไม่เคยเตือน
  let wait = null;     // เรื่องที่รอขึ้น
  const asked = new Set();
  const times = (kind) => session.state.events.filter((e) => e.type === 'nudge' && e.kind === kind && e.round === session.state.round).length;

  // หน้าการ์ดสรุปตัวจริง พลิกอ่านและเก็บได้เหมือนเดิม ปิดแล้วกลับมาที่ข้อเดิม
  function peek() {
    const text = memo(lesson);
    const actions = h('div', { class: 'cta pair' }, saveButton(lesson, session, text), h('button', { type: 'button', class: 'btn', onclick: () => box.close() }, 'กลับไปตอบ'));
    const box = h('dialog', { class: 'peek', 'aria-label': 'การ์ดสรุป', onclose: () => box.remove() },
      cardReader(lesson, text, actions, () => session.log('card_view', { card: lesson.card.id, from: 'nudge' }), true));
    document.body.append(box);
    box.showModal();
  }

  function show(host, kind, inQuiz) {
    const n = times(kind) + 1;
    if (kind === 'guess') calm = 0;
    session.log('nudge', { kind, attempt: n });
    tell(host, kind, inQuiz, n);
  }

  function tell(host, kind, inQuiz, n) {
    const go = ['ทำต่อ', () => {}];
    const card = ['ดูการ์ด แล้วค่อยตอบ', peek];
    if (kind === 'stuck') return feedback(host, 'stuck', `ผิด ${STUCK} ครั้งแล้ว ดูการ์ดก่อน แล้วกลับมาทำต่อ`, [card, go]);
    if (n === 1) return feedback(host, 'slow', `ตอบเร็วและผิดไป ${GUESS} ครั้ง\nอ่านคำถามให้จบก่อนเลือก`, [['อ่านก่อนตอบ', () => {}]], 0, '', 3);
    return feedback(host, 'rush', inQuiz ? 'เดาต่อก็ผิดซ้ำ ดูการ์ดก่อนดีกว่า\nครูจะเห็นว่าคลิปนี้ตอบรีบหลายครั้ง' : 'เดาต่อก็ผิดซ้ำ อ่านให้จบก่อนเลือก\nครูจะเห็นว่าคลิปนี้ตอบรีบหลายครั้ง', inQuiz ? [card, go] : [['อ่านก่อนตอบ', () => {}]], 0, '', 3);
  }

  // รอให้กล่องเฉลยปิดก่อน ไม่ขึ้นซ้อนกัน ถ้านักเรียนกำลังย้อนดูคลิปอยู่แล้ว ไม่ต้องเตือน
  function soon(kind, host, inQuiz) {
    wait = kind;
    const open = () => {
      const box = document.querySelector('dialog[open]');
      if (box) { box.addEventListener('close', () => setTimeout(open, 60), { once: true }); return; }
      wait = null;
      if (!host.isConnected || document.querySelector('.watch:not(.asking)')) return;
      show(host, kind, inQuiz);
    };
    setTimeout(open, 60);
  }

  function praise(quiet) {
    if (!quiet) session.log('nudge', { kind: 'better' });
    play('good');
    const box = h('p', { class: 'coach-ok', role: 'status' }, icon('tick', 18), 'ดีขึ้นแล้ว อ่านก่อนตอบแบบนี้เลย');
    document.body.append(box);
    setTimeout(() => box.remove(), 4200);
  }

  // ครูดูตัวอย่างคำเตือนในเครื่อง (?nudge=) ไม่นับเป็นการเตือน
  function sample(kind, host) {
    if (kind === 'better') return praise(true);
    tell(host, kind === 'stuck' ? 'stuck' : 'guess', true, kind === 'rush' ? 2 : 1);
  }

  // เรียกหลังบันทึกคำตอบทุกครั้ง · e = { q, form, correct, fast, wrongs } · wrongs = ผิดในข้อนี้แล้วกี่ครั้ง
  return Object.assign(see, { sample });
  function see(e, host, inQuiz = false) {
    if (typeof e.correct !== 'boolean' || e.form === 'recall') return;
    const rush = e.fast && !e.correct;
    last = [...last, rush].slice(-LOOK);
    if (calm != null) {
      calm = e.fast ? 0 : calm + 1;
      if (calm >= BETTER) { calm = null; last = []; praise(); return; }
    }
    if (wait) return;
    if (last.filter(Boolean).length >= GUESS) {
      last = [];
      if (times('guess') < MOST) soon('guess', host, inQuiz);
      return;
    }
    if (inQuiz && !e.fast && !e.correct && e.wrongs >= STUCK && !asked.has(e.q) && times('stuck') < MOST) { asked.add(e.q); soon('stuck', host, true); }
  }
}
