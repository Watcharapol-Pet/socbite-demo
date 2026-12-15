// เกมย้ายเงิน 3 ช่อง (flow): ตอบถูกเงินวิ่งเข้าหรือออกจากช่องประชาชน ตอบผิดเงินวิ่งผิดทางให้ดู แล้วย้อนกลับ
// rounds[{ name, start, steps[{ icon, who, prompt, options[{ id, text, good, move, path, result }] }] }]
//   start, move = ระดับเงินในช่องประชาชน (0 = พอดี ลบ = น้อยไป บวก = มากไป) · path = เงินวิ่งผ่านช่องไหนบ้าง: gov people bank cb
//   shuffle: true = สลับลำดับด่าน
import { h, icon, art } from '../ui.js';
import { shake, shuffle } from './quiz-kit.js';

const PLACES = { gov: ['รัฐบาล', 'fiscal'], people: ['ประชาชน', null], cb: ['ธนาคารกลาง', 'bank-central'], bank: ['ธนาคารพาณิชย์', 'bank'] };
const FLY = 4;   // จำนวนธนบัตรที่วิ่งต่อหนึ่งตา
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

export function flow(q, api) {
  const rounds = q.shuffle ? shuffle(q.rounds) : q.rounds;
  let level = rounds[0].start;
  let wrongs = 0;

  const piles = {};
  const pile = (id) => (piles[id] = h('span', { class: 'notes' }));
  const shop = h('img', { class: 'shop', alt: '', width: 120, height: 72 });
  const mood = h('b', { class: 'mood' });
  const lane = (id) => h('div', { class: `lane ${id}` }, h('p', {}, PLACES[id][0]),
    PLACES[id][1] ? h('img', { src: art(PLACES[id][1]), alt: '', width: 52, height: 52 }) : shop, pile(id), id === 'people' && mood);
  const lanes = { gov: lane('gov'), people: lane('people'), cb: lane('cb') };
  const gate = h('span', { class: 'gate' }, h('img', { src: art('bank'), alt: '', width: 34, height: 34 }), 'ธนาคารพาณิชย์');
  const board = h('div', { class: 'lanes', role: 'img' }, lanes.gov, lanes.people, lanes.cb, gate);
  const pin = h('i', { class: 'pin' });
  const gauge = h('div', { class: 'gauge' }, h('div', { class: 'bar' }, pin), h('p', {}, h('span', {}, 'เงินน้อยไป'), h('span', {}, 'พอดี'), h('span', {}, 'เงินมากไป')));
  const stage = h('div', { class: 'turn' });
  const stock = { gov: 6, cb: 6 };   // ธนบัตรที่เห็นในช่องรัฐบาลและธนาคารกลาง
  const shift = (path, n) => {
    if (path?.[0] in stock) stock[path[0]] -= n;
    if (path?.at(-1) in stock) stock[path.at(-1)] += n;
  };
  const spot = { gov: piles.gov, people: piles.people, cb: piles.cb, bank: gate };

  const fillPile = (el, n) => {
    while (el.children.length > n) el.lastChild.remove();
    while (el.children.length < n) el.append(h('i', { class: 'note' }));
  };
  function paint() {
    const v = Math.max(-5, Math.min(5, level));
    lanes.people.style.flexGrow = 1.75 + v * 0.2;
    fillPile(piles.people, Math.round(10 + v * 2));
    fillPile(piles.gov, stock.gov);
    fillPile(piles.cb, stock.cb);
    pin.style.setProperty('--at', `${50 + v * 9}%`);
    const at = v <= -1.5 ? 'low' : v >= 1.5 ? 'hot' : 'ok';
    const text = { low: 'ร้านเงียบ ของ\u2060เหลือ', ok: 'ซื้อขายพอดี', hot: 'คนแน่น ของ\u2060ไม่\u2060พอ' }[at];
    shop.src = art(`shop-${at}`);
    mood.textContent = text;
    mood.className = `mood ${at}`;
    board.setAttribute('aria-label', `เงินในช่องประชาชน${{ low: 'น้อยไป', ok: 'พอดี', hot: 'มากไป' }[at]} ${text}`);
  }

  // ธนบัตรวิ่งผ่านทีละช่องตาม path
  async function run(path) {
    if (!path || still()) return;
    const base = board.getBoundingClientRect();
    const at = path.map((id) => { const r = spot[id].getBoundingClientRect(); return [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top]; });
    const legs = path.length - 1;
    const notes = Array.from({ length: FLY }, (_, i) => {
      const n = h('i', { class: 'note fly' });
      board.append(n);
      const dy = (i - (FLY - 1) / 2) * 9;
      n.animate(at.flatMap(([x, y], k) => {
        const stop = { transform: `translate(${x - 15}px, ${y - 9 + dy}px) scale(1.15)` };
        return k > 0 && k < legs ? [{ ...stop, offset: k / legs - 0.06 }, { ...stop, offset: k / legs + 0.06 }] : [{ ...stop, offset: k / legs }];
      }), { duration: 650 * legs, delay: i * 110, fill: 'both', easing: 'ease-in-out' });
      return n;
    });
    if (path.includes('bank')) gate.classList.add('on');
    await wait(650 * legs + FLY * 110);
    notes.forEach((n) => n.remove());
    gate.classList.remove('on');
  }

  const steps = rounds.flatMap((r, i) => r.steps.map((s, k) => ({ ...s, round: r, first: k === 0, tag: rounds.length > 1 ? `ด่าน ${i + 1} · ${k + 1}/${r.steps.length}` : `ตาที่ ${k + 1}/${r.steps.length}` })));

  function turn(n, tried = new Set()) {
    const s = steps[n];
    if (s.first && !tried.size) level = s.round.start;
    paint();
    Object.entries(lanes).forEach(([id, el]) => el.classList.toggle('now', id === s.who));
    stage.replaceChildren(
      h('div', { class: 'tool' }, s.icon && h('img', { src: art(s.icon), alt: '', width: 48, height: 48 }), h('div', {}, h('b', { class: 'tag' }, s.tag), h('h2', {}, s.prompt))),
      h('div', { class: 'opts' }, s.options.map((o) => h('button', { type: 'button', class: `opt${tried.has(o) ? ' no' : ''}`, disabled: tried.has(o), onclick: () => choose(n, o, tried) }, o.text))));
    if (n > 0 || tried.size) api.ready(tried.size ? '' : stage.textContent);   // ลองใหม่ไม่ต้องอ่านโจทย์ซ้ำ
  }

  async function choose(n, o, tried) {
    const s = steps[n];
    const good = Boolean(o.good);
    api.record(`${s.round.name}-${s.round.steps.findIndex((x) => x.prompt === s.prompt) + 1}-${o.id}`, good);
    stage.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    board.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    await run(o.path);
    const before = level;
    level += o.move ?? 0;
    shift(o.path, 2);
    paint();
    if (!good) { wrongs += 1; tried.add(o); shake(board); }
    const last = n + 1 === steps.length;
    const back = async () => {
      if (o.path) { go.disabled = true; await run([...o.path].reverse()); }
      level = before;
      shift(o.path, -2);
      turn(n, tried);
    };
    const go = h('button', { type: 'button', class: 'btn', onclick: () => (good ? turn(n + 1) : back()) }, good ? (steps[n + 1]?.first ? 'ด่านต่อไป' : 'ไปต่อ') : o.path ? 'ย้อนเงินกลับ ลองใหม่' : 'ลองใหม่');
    stage.replaceChildren(
      h('p', { class: 'picked' }, `เลือก: ${o.text}`),
      h('div', { class: `verdict ${good ? 'good' : 'bad'}` }, icon(good ? 'check' : 'back', 24), h('p', {}, o.result)),
      ...(good && last ? [] : [go]));
    if (good && last) { board.classList.add('win'); return api.done({ correct: true, clean: wrongs === 0 }); }
    api.sound(good);
    go.focus({ preventScroll: true });
    go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  turn(0);
  return h('div', { class: 'flow' }, h('div', { class: 'card money' }, board, gauge), stage);
}
