// ควิซช่วยจำ: เปิดคู่ความจำ (recall) และตอบไวต่อเนื่อง (rapid)
// รับ (ข้อ, api) เหมือนแบบอื่นใน quiz.js
import { h, icon, art } from '../ui.js';
import { mark, shake, shuffle } from './quiz-kit.js';

// เปิดคู่ความจำ: pairs[{ id, term, text }] เปิดทีละสองใบ ชื่อกับความหมายที่เป็นคู่กันจะเปิดค้างไว้
// เปิดผิดคู่เป็นเรื่องปกติของเกม จึงไม่บันทึกเป็นตอบผิด แต่ดูจำนวนครั้งที่เปิดแทน
export function recall(q, api) {
  let open = [];
  let found = 0;
  let turns = 0;
  let busy = false;
  const count = h('p', { class: 'mut left', 'aria-live': 'polite' });
  const paint = () => { count.textContent = `ได้แล้ว ${found} จาก ${q.pairs.length} คู่ · เปิดไป ${turns} ครั้ง`; };

  const flip = (c) => {
    if (busy || open.includes(c) || c.el.disabled) return;
    c.el.classList.add('up');
    c.el.setAttribute('aria-label', c.text);
    open.push(c);
    if (open.length < 2) return api.hint('');
    turns += 1;
    const [a, b] = open;
    if (a.id === b.id) {
      found += 1;
      open = [];
      [a, b].forEach((x) => { x.el.classList.add('ok'); x.el.disabled = true; });
      paint();
      if (found < q.pairs.length) return api.sound(true);
      api.record(`turns-${turns}`, true);
      return api.done({ correct: true, clean: turns <= q.pairs.length * 2 });
    }
    paint();
    busy = true;
    // ค้างไว้ให้อ่านทันก่อนคว่ำ แตะที่ใดก็ได้เพื่อคว่ำเร็วขึ้น
    const timer = setTimeout(close, 2600);
    setTimeout(() => board.addEventListener('click', close, { once: true }));
    function close() {
      clearTimeout(timer);
      board.removeEventListener('click', close);
      open.forEach((x) => { x.el.classList.remove('up'); x.el.setAttribute('aria-label', 'การ์ดคว่ำ'); });
      open = [];
      busy = false;
    }
  };

  const cards = shuffle(q.pairs.flatMap((p) => [{ id: p.id, text: p.term, term: true }, { id: p.id, text: p.text }]));
  // หลังการ์ดแบบ ก+ง (ครูเลือก 20 ธ.ค. 2569): ลายจุดจาง · เลขตำแหน่งกลางการ์ด ช่วยจำ · โลโก้เล็กมุมล่าง
  const board = h('div', { class: 'recall' }, cards.map((c, n) => {
    c.el = h('button', { type: 'button', class: 'flip', 'aria-label': 'การ์ดคว่ำ', onclick: () => flip(c) },
      h('span', { class: 'recall-cover' }, h('b', { class: 'recall-no' }, n + 1), h('img', { src: 'assets/lime.svg', alt: '', width: 18, height: 18 })),
      h('span', { class: `front${c.term ? ' term' : ''}` }, c.text));
    return c.el;
  }));
  paint();
  return h('div', {}, board, count);
}

// ตอบไว: cards[{ id, text, answer, why }] labels[{ id, text, icon }]
// ข้อที่ผิดจะวนกลับมาถามใหม่ จนกว่าจะตอบถูกครบทุกใบ
export function rapid(q, api) {
  const queue = shuffle(q.cards);
  const total = q.cards.length;
  let wrongs = 0;
  let streak = 0;
  let best = 0;
  const seen = new Set();
  const bar = h('i');
  const left = h('span');
  const fire = h('b');
  const face = h('p', { 'aria-live': 'polite' });
  const nth = h('span', { class: 'nth' });
  const deck = h('div', { class: 'deck' }, h('div', { class: 'quick' }, nth, face));
  const buttons = h('div', { class: 'opts labels' });
  const root = h('div', { class: 'rapid' }, h('div', { class: 'run' }, left, fire), h('div', { class: 'meter' }, bar), deck, buttons);

  function deal() {
    const c = queue[0];
    const done = total - queue.length;
    left.textContent = `ตอบถูกแล้ว ${done} จาก ${total}`;
    fire.textContent = streak > 1 ? `ถูกติดกัน ${streak}` : '';
    bar.style.width = `${(done / total) * 100}%`;
    deck.classList.remove('in', 'out');
    void deck.offsetWidth;   // เริ่มการเคลื่อนไหวใหม่ทุกใบ
    deck.classList.add('in');
    if (!c) {
      nth.textContent = 'ครบทั้งสำรับ';
      face.textContent = `ตอบถูกติดกันมากที่สุด ${best} ใบ`;
      deck.style.setProperty('--left', 0);
      buttons.remove();
      return api.done({ correct: true, clean: wrongs === 0 });
    }
    const again = seen.has(c.id);
    seen.add(c.id);
    nth.textContent = again ? 'กลับมาอีกครั้ง' : `ใบที่ ${seen.size}`;
    face.textContent = c.text;
    deck.style.setProperty('--left', Math.min(2, queue.length - 1));
    root.querySelectorAll('.why, .btn').forEach((x) => x.remove());
    if (seen.size > 1 || again) api.ready(c.text);
    buttons.replaceChildren(...(c.labels ?? q.labels).map((l) => {   // บัตรบางใบมีปุ่มของตัวเอง
      const b = h('button', { type: 'button', class: 'opt', 'data-id': l.id, onclick: () => tap(c, l, b) },
        l.icon && h('img', { src: art(l.icon), alt: '', width: 52, height: 52 }), h('span', {}, l.text));
      return b;
    }));
  }

  function tap(c, l, btn) {
    const correct = l.id === c.answer;
    api.record(`${c.id}-${l.id}`, correct);
    const all = [...buttons.children];
    all.forEach((b) => { b.disabled = true; });
    mark(all.find((b) => b.dataset.id === c.answer), 'ok');
    queue.shift();
    if (correct) {
      streak += 1;
      best = Math.max(best, streak);
      api.hint('');
      deck.classList.replace('in', 'out');
      return setTimeout(deal, 650);
    }
    wrongs += 1;
    streak = 0;
    mark(btn, 'no');
    shake(deck);
    queue.splice(Math.min(3, queue.length), 0, c);
    api.sound(false);
    const why = h('p', { class: 'verdict bad why' }, icon('bulb', 24), c.why);
    const go = h('button', { type: 'button', class: 'btn', onclick: deal }, icon('play', 18), 'จำแล้ว ไปต่อ');
    buttons.after(why, go);
    go.focus({ preventScroll: true });
    go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  deal();
  return root;
}
