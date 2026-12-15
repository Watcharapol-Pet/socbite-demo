import { h, icon, art, clock } from '../ui.js';
import { stopCount, maxXp } from '../content.js';

export function goalScreen(lesson, { next, resume, restart, go, session }) {
  const { covers, preview } = lesson;
  const fact = (n, label) => h('li', {}, h('span', { class: 'num' }, n), label);

  const big = (onclick, ic, text) => h('button', { type: 'button', class: 'btn', onclick }, icon(ic, 22), text);
  const small = (onclick, text) => h('button', { type: 'button', class: 'plain', onclick }, text);
  const { state } = session;
  const where = {
    video: () => `คลิป นาที ${clock(state.clip.at)}`,
    card: () => 'การ์ดสรุป',
    quiz: () => (state.quizAt < lesson.quiz.length ? `ควิซข้อ ${state.quizAt + 1}` : 'ประเมินตัวเอง'),
    finish: () => 'ประเมินตัวเอง',
  };
  const cta = state.finished
    ? [big(() => go('finish'), 'flag', 'ดูเหรียญและผลการเรียน'), small(restart, 'เรียนซ้ำอีกรอบ')]
    : session.started
      ? [big(resume.go, 'play', `เรียนต่อ: ${where[resume.id]()}`), small(restart, 'เริ่มใหม่ตั้งแต่ต้น')]
      : [big(next, 'play', 'เริ่มเรียน')];

  return h('section', { class: 'goal' },
    h('div', { class: 'cinema-cover' },
      h('picture', { class: 'cover' },
        h('img', { src: covers.wide, alt: `ปก EP.${lesson.ep} ${lesson.title}`, width: 1280, height: 720 })),
      h('div', { class: 'heading' },
        h('p', { class: 'eyebrow' }, `หน่วย ${lesson.unit} · EP.${lesson.ep}`,
          state.finished && h('span', { class: 'status' }, icon('check', 18), 'เรียนจบแล้ว')),
        h('h1', {}, lesson.title),
        h('p', { class: 'subtitle' }, lesson.subtitle))),
    h('ul', { class: 'facts' },
      fact(clock(lesson.durationSec), 'นาที'),
      fact(stopCount(lesson), 'จุดหยุดถาม'),
      fact(`+${maxXp(lesson)}`, 'XP สูงสุด')),
    h('div', { class: 'cta' }, cta),
    h('details', { class: 'curriculum' },
      h('summary', {}, 'ตัวชี้วัดและสาระสำคัญ'),
      h('div', { class: 'curriculum-body' },
        h('div', { class: 'indicator' },
          h('h2', { class: 'lbl' }, `ตัวชี้วัด ${lesson.indicator.code}`),
          h('p', {}, lesson.indicator.text)),
        h('div', { class: 'key-idea' },
          h('h2', { class: 'lbl' }, 'สาระสำคัญ'),
          h('p', {}, lesson.keyIdea)))),
    h('div', { class: 'card aim' },
      h('h2', { class: 'lbl' }, icon('target', 20), 'เป้าหมายการเรียนรู้'),
      h('p', {}, lesson.goal)),
    h('div', { class: 'card moments' },
      h('h2', {}, 'หัวข้อสำคัญในคลิป'),
      h('ul', {}, preview.items.map((it) =>
        h('li', {}, h('img', { src: art(it.icon), alt: '', width: 32, height: 32 }), h('span', {}, it.text))))));
}
