// หน้าทบทวนก่อนเรียน: ทำทีละข้อ ไม่นับคะแนน · ปุ่ม "ข้ามและเริ่มบทเรียน" อยู่ทุกขั้น
// ตอบผิดครั้งแรกจบข้อนั้นทันที ดูคำอธิบายสั้น ๆ แล้วไปต่อ (ไม่ต้องตอบซ้ำจนถูก) · ตอบถูกครบก็ดูคำอธิบายแล้วไปต่อ
import { h, scene } from '../ui.js';
import { feedback } from './feedback.js';
import { answerBox, howTo } from './quiz.js';
import { play } from '../sound.js';
import { L } from '../lang.js';

export function recapScreen(items, { session, done }) {
  const root = h('section', { class: 'quiz recap' });
  let at = 0;

  const skip = () => {
    session.log('recap_skip', { q: items[at]?.id, from: items[at]?.from, item: at + 1 });   // ห้ามใช้ชื่อ at (ทับเวลาของเหตุการณ์)
    done();
  };

  function show(i) {
    at = i;
    const q = items[i];
    const shownAt = performance.now();
    const foot = h('div', { class: 'foot', 'aria-live': 'polite' });
    let over = false;
    const finish = (correct) => {
      if (over) return;
      over = true;
      session.log('recap_done', { q: q.id, from: q.from, correct, ms: Math.round(performance.now() - shownAt) });
      reply.inert = true;   // ตอบผิดแล้วไม่ให้ตอบซ้ำ
      const last = i === items.length - 1;
      play(correct ? 'good' : 'bad');
      feedback(foot, correct ? 'correct' : 'explain', q.explain,
        [[last ? L('เริ่มบทเรียน', 'Start lesson') : L('ข้อถัดไป', 'Next'), () => (last ? done() : show(i + 1))]]);
    };
    const api = {
      record(choice, correct) {
        if (over) return;
        session.log('recap_answer', { q: q.id, from: q.from, form: q.type, choice, correct });
        if (correct === false) finish(false);
      },
      ready: () => {},
      sound: (good) => play(good ? 'note' : 'bad'),
      hint: () => {},
      write: () => {},
      done: ({ correct }) => finish(correct),
    };
    const reply = h('div', { class: 'reply' }, answerBox(q, api));
    root.replaceChildren(
      h('div', { class: 'ask' },
        h('div', { class: 'quiz-head' },
          h('p', { class: 'lbl' }, L('ทบทวนก่อนเรียน', 'Quick review')),
          h('p', { class: 'mut' }, `${items.length > 1 ? `${L('ข้อ', 'Item')} ${i + 1}/${items.length} · ` : ''}${L('ไม่นับคะแนน', 'Not scored')}`),
          h('button', { type: 'button', class: 'recap-skip', onclick: skip }, L('ข้ามและเริ่มบทเรียน', 'Skip and start lesson'))),
        h('h1', { tabindex: '-1' }, q.prompt),
        h('p', { class: 'mut' }, q.type === 'rapid' ? L('อ่านให้จบ แล้วแตะคำตอบ', 'Read it all, then tap your answer') : howTo(q) ?? ''),   // ตอบไว: ตอบผิดไม่วนกลับมาในหน้านี้
        q.image && h('img', { class: 'scene', src: scene(q.image), alt: q.imageAlt ?? '', width: 1080, height: 540 })),
      reply, foot);
    scrollTo(0, 0);
  }

  session.state.recapSeen = true;   // เปิดแล้วนับว่าเห็นแล้ว ปิดแอปกลางทางก็ไม่บังคับทำซ้ำ
  session.keep();
  session.log('recap_show', { items: items.map((q) => q.id) });
  show(0);
  return { el: root };
}
