import {L} from '../lang.js';
import { h, icon, art } from '../ui.js';
import { play, prepareMusic } from '../sound.js';
import { flush } from '../sync.js';
import { cardReader } from './card-reader.js';

// **คำ** ในไฟล์เนื้อหา = คำสำคัญที่เน้นสี
const rich = (text) => text.split('**').map((s, i) => (i % 2 ? h('b', {}, s) : s));

// นิยามหลัก: ชื่อเรื่อง คือ ความหมาย
const lead = ({ term, text }) => h('p', { class: 'lead' }, h('strong', {}, term), ' คือ ', rich(text));

const list = ({ items, big }) => h('ol', { class: `defs${big ? ' big' : ''}`, style: `--n:${items.length}` }, items.map((it) =>
  h('li', {},
    h('img', { src: art(it.icon), alt: '', width: 84, height: 84 }),
    h('div', {},
      h('h2', {}, it.title),
      h('p', {}, rich(it.text)),
      it.more?.map((m) => h('p', { class: 'more' }, m))))));

const tips = ({ title, items }) => h('section', { class: 'tips' }, h('h2', {}, title), h('ul', {}, items.map((n) => h('li', {}, n))));

// การ์ดแบบเทียบยอด: แท่งก่อนและหลัง ความสูงแต่ละส่วนตามจำนวนเงิน
function compare({ items, unit, note }) {
  const sum = (it) => it.parts.reduce((n, p) => n + p.value, 0);
  const max = Math.max(...items.map(sum));
  const num = (n) => n.toLocaleString('en-US');
  return h('div', { class: 'compare' },
    h('div', { class: 'bars' }, items.map((it) => h('figure', {},
      h('figcaption', {}, it.title),
      h('div', { class: 'bar', style: `--h:${sum(it) / max}` }, it.parts.map((p) =>
        h('span', { class: p.color, style: `flex:${p.value}` }, h('b', {}, p.label), num(p.value)))),
      h('p', {}, 'รวม ', h('b', {}, num(sum(it))), ` ${unit}`)))),
    h('p', { class: 'note' }, note));
}

// ตัวการ์ด ใช้ทั้งในบทเรียนและสมุดการ์ด
export const memo = ({ ep, card }) => h('article', { class: 'memo' },
  h('header', {}, h('p', {}, `สรุปความรู้ · EP.${ep}`), h('h1', {}, card.title)),
  h('div', { class: 'know' },
    card.lead && lead(card.lead),
    card.compare ? compare(card.compare) : list(card),
    card.tips && tips(card.tips)),
  h('span', { class: 'stamp', 'aria-hidden': 'true' }, icon('check', 22), L('เก็บแล้ว','Saved')));

export function saveButton({ card }, session, box) {
  const btn = h('button', { type: 'button', class: 'btn2 keep', onclick: () => {
    const saved = session.toggleCard(card.id);
    session.log(saved ? 'card_save' : 'card_remove', { card: card.id });
    if (saved) play('good');
    paint();
  } });
  function paint() {
    const saved = session.hasCard(card.id);
    box.classList.toggle('saved', saved);
    btn.setAttribute('aria-pressed', saved);
    btn.replaceChildren(icon(saved ? 'check' : 'bookmark', 22), saved ? L('เก็บแล้ว','Saved') : L('เก็บการ์ด','Save card'));
  }
  paint();
  return btn;
}

export function cardScreen(lesson, { next, session, go }) {
  const box = memo(lesson);
  prepareMusic();
  const actions = h('div', { class: 'cta pair' }, saveButton(lesson, session, box), session.state.finished
    ? h('button', { type: 'button', class: 'btn', onclick: () => go('finish') }, L('กลับไปดูเหรียญ','View medal'))
    : h('button', { type: 'button', class: 'btn', onclick: next }, L('ไปควิซฝึก','Practice quiz')));
  return cardReader(lesson, box, actions, () => {
    session.log('card_view', { card: lesson.card.id });
    flush();
  });
}
