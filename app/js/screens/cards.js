import {L} from '../lang.js';
// สมุดการ์ด (#cards) และเปิดการ์ดทบทวนทีละใบ (#card-03)
import { h, icon } from '../ui.js';
import { loadLesson } from '../content.js';
import { createSession } from '../session.js';
import { flush } from '../sync.js';
import { memo, saveButton } from './card.js';
import { cardBand, cardFront, cardReader } from './card-reader.js';
import { door, padlock } from '../lock.js';
import { cover } from './lessons.js';

// หน้าการ์ดสะสม หากตอนนั้นไม่มีภาพหน้าการ์ดให้ใช้ปกคลิป
function thumb(c) {
  const img = cardFront(c.ep, true);
  const box = h('span', { class: 'thumb' }, img, cardBand(c.ep), !c.cards && (c.needs ? padlock(24) : h('i', {}, icon('bookmark', 24))));
  img.addEventListener('error', () => img.replaceWith(cover(c.ep, 'tall')), { once: true });
  return box;
}

export function cardsScreen({ clips, me }) {
  const book=h('div',{class:'hub cards'},
    h('header', { class: 'title' }, h('h1', {}, L('สมุดการ์ด','Card album')), h('p', {}, L(`เก็บแล้ว ${me.cards} จาก ${clips.length} ใบ`,me.cards+' / '+clips.length+' saved'))),
    h('ul', { class: 'book' }, me.all.map((c) => {
      const state = c.cards ? L('แตะเพื่อทบทวน','Tap to review') : c.seen ? L('ยังไม่ได้เก็บ แตะเพื่อเปิด','Tap to open') : L('ยังไม่ได้เก็บ','Not saved');
      return h('li', {}, door(c, { class: c.cards ? null : 'none', ...(c.seen && { href: `./#card-${c.ep}` }) },
        thumb(c), h('b', {}, c.title), h('small', {}, `EP.${c.ep}`, h('span',{class:'sr'},state))));
    })));
  const list=book.querySelector('.book');
  const message=h('p',{class:'noSaved',hidden:true,role:'status'},L('เมื่อเรียนถึงการ์ดสรุป แตะเก็บการ์ดเพื่อกลับมาทบทวนที่นี่','Save a card during a lesson to review it here.'));
  const filters=h('div',{class:'deckSwitch',role:'group','aria-label':L('เลือกการ์ด','Filter cards')});
  [L('ทั้งหมด','All'),L('เก็บแล้ว','Saved')].forEach((label,i)=>{
    const btn=h('button',{type:'button','aria-pressed':String(i===0),onclick:()=>{
      for(const b of filters.children)b.setAttribute('aria-pressed',String(b===btn));
      Array.from(list.children).forEach((li,j)=>li.hidden=!!i && !me.all[j].cards);
      message.hidden=!i || !!me.cards;
    }},label);
    filters.append(btn);
  });
  list.before(filters,message);
  return book;
}

export async function reviewScreen({ me, ep }) {
  const lesson = await loadLesson(ep);
  const session = createSession(lesson, () => {});

  // พลิกไปมาเฉพาะใบที่เก็บไว้ (และใบที่เปิดอยู่)
  const deck = me.all.filter((c) => c.cards || c.ep === ep);
  const at = deck.findIndex((c) => c.ep === ep);
  const turn = (c, text, side) => {
    const inner = [icon('next', 22), h('span', {}, text)];
    return c ? h('a', { class: `btn2 ${side}`, href: `./#card-${c.ep}`, 'aria-label': `${text} EP.${c.ep} ${c.title}` }, inner) : h('span', { class: `btn2 off ${side}`, 'aria-hidden': 'true' }, inner);
  };
  const box = memo(lesson);
  const actions = h('div', { class: 'turns' }, turn(deck[at - 1], L('ก่อนหน้า','Previous'), 'prev'), saveButton(lesson, session, box), turn(deck[at + 1], L('ถัดไป','Next'), 'fore'));
  return h('div', { class: 'hub review' },
    h('header', { class: 'back' }, h('a', { class: 'icon-btn', href: './#cards', 'aria-label': L('กลับไปสมุดการ์ด','Back to album') }, icon('next', 22)),
      h('div', {}, h('p', {}, L('สมุดการ์ด','Card album')), h('h1', {}, L(`ใบที่ ${at + 1} จาก ${deck.length}`,`Card ${at+1} of ${deck.length}`)))),
    cardReader(lesson, box, actions, () => {
      session.log('card_view', { card: lesson.card.id });
      flush();
    }));
}
