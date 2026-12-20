import {L} from '../lang.js';
import { h, icon } from '../ui.js';
import { play, prepareMusic } from '../sound.js';
import { flush } from '../sync.js';
import { cardReader } from './card-reader.js';

// ตัวการ์ด ใช้ทั้งในบทเรียนและสมุดการ์ด
// (ครูสั่ง 20 ธ.ค. 2569) การ์ดใช้แบบรูปภาพอย่างเดียว ไม่มีการ์ดข้อความสำรองแล้ว
// ตัวนี้เหลือหน้าที่ 2 อย่าง: จำสถานะ "เก็บแล้ว" (class saved) และบอกชื่อการ์ดให้โปรแกรมอ่านหน้าจอ
export const memo = ({ card }) => h('article', { class: 'memo', 'aria-label': card.title });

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
