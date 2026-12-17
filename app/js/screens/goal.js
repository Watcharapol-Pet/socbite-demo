import { h, icon, art, clock } from '../ui.js';
import { stopCount, maxXp } from '../content.js';
import { play } from '../sound.js';

const AIMS = [['K', 'ความรู้'], ['P', 'ทักษะ'], ['A', 'เจตคติ'], ['V', 'ค่านิยม']];

// ปุ่มกลม 4 ด้านบนเส้นเดียวกัน เปิด K ไว้ก่อน กดด้านไหนก่อนก็ได้ หัวลูกศรเลื่อนตามด้านที่เลือก (--at) · ข้อความทั้ง 4 ซ้อนอยู่ช่องเดียวกัน การ์ดจึงสูงเท่าเดิมทุกด้าน
function aimCard(aims) {
  let at = 0;
  const tabs = AIMS.map(([key, name], i) => h('button', { type: 'button', role: 'tab', id: `aim-tab-${key}`, 'aria-controls': `aim-${key}`, 'data-step': i, onclick: () => pick(i) },
    h('b', {}, key), h('span', {}, name)));
  const says = AIMS.map(([key]) => h('p', { role: 'tabpanel', id: `aim-${key}`, 'aria-labelledby': `aim-tab-${key}` }, aims[key]));
  const pick = (i, focus) => {
    card.classList.toggle('fresh', !card.isConnected);   // วงอื่นกระเพื่อมชวนให้แตะ จนกว่าจะแตะครั้งแรก
    at = (i + AIMS.length) % AIMS.length;
    card.style.setProperty('--at', at);
    tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === at); t.tabIndex = n === at ? 0 : -1; });
    says.forEach((p, n) => p.classList.toggle('on', n === at));
    if (focus) tabs[at].focus();
  };
  const bar = h('div', { class: 'aim-tabs', role: 'tablist', 'aria-label': 'เป้าหมายการเรียนรู้', onkeydown: (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pick(at + step, true); play('step', at); }
  } }, tabs);
  let x = 0, y = 0;
  const body = h('div', { class: 'aim-says',
    ontouchstart: (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; },
    ontouchend: (e) => {
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { pick(Math.max(0, Math.min(3, at + (dx < 0 ? 1 : -1)))); play('step', at); }
    } }, says);
  const card = h('div', { class: 'card aim' }, h('h2', { class: 'lbl' }, icon('target', 20), 'เป้าหมายการเรียนรู้'), bar, body);
  pick(0);
  return card;
}

export function goalScreen(lesson, { next, resume, restart, go, session }) {
  const { covers, preview } = lesson;
  const fact = (n, label) => h('li', {}, h('span', { class: 'num' }, n), h('span', {}, label));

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
        h('div', { class: 'under' }, h('p', { class: 'eyebrow' }, `หน่วย ${lesson.unit} · EP.${lesson.ep}`),
          h('ul', { class: 'facts' },
            fact(clock(lesson.durationSec), 'นาที'),
            fact(stopCount(lesson), 'จุดหยุด'),
            fact(`+${maxXp(lesson)}`, 'XP'))),
        h('h1', {}, lesson.title),
        h('p', { class: 'subtitle' }, lesson.subtitle),
        state.finished && h('p', { class: 'status' }, icon('check', 18), 'เรียนจบแล้ว'))),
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
    aimCard(lesson.aims),
    h('div', { class: 'card moments' },
      h('h2', {}, 'หัวข้อสำคัญในคลิป'),
      h('ul', {}, preview.items.map((it) =>
        h('li', {}, h('img', { src: art(it.icon), alt: '', width: 32, height: 32 }), h('span', {}, it.text))))));
}
