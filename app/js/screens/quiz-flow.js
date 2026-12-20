// เกมย้ายเงิน 3 ช่อง (flow): ตอบถูกเงินวิ่งเข้าหรือออกจากช่องประชาชน ตอบผิดเงินวิ่งผิดทางให้ดู แล้วย้อนกลับ
// rounds[{ name, start, steps[{ icon, who, prompt, options[{ id, text, good, move, path, result }] }] }]
//   start, move = ระดับเงินในช่องประชาชน (0 = พอดี ลบ = น้อยไป บวก = มากไป) · path = เงินวิ่งผ่านช่องไหนบ้าง: gov people bank cb
//   shuffle: true = สลับลำดับด่าน
// (V2.2 หน่วย 5) step.blind = ตาวินิจฉัย ซ่อนเข็ม ภาพร้าน และคำบอกอาการ จนตอบถูก · step.facts = ข้อมูลประกอบเป็นข้อ ๆ
//   step.duo + sides[{ who, options }] = เลือกรัฐบาลกับธนาคารกลางในหน้าเดียว แล้วยืนยันคู่ ผลขึ้นหลังเลือกครบ · step.hint = คำใบ้เมื่อคู่ผิด
//   round.write = เขียนเหตุผลหนึ่งประโยคก่อนดูเงินเคลื่อน { prompt, sample } · round.extra = คำถามคิดต่อ ไม่บังคับ
import { h, icon, art } from '../ui.js';
import { shake, shuffle, writeThen } from './quiz-kit.js';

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
  // (ครูสั่ง 20 ธ.ค. 2569) ไม่แสดงป้ายธนาคารพาณิชย์บนกระดาน เงินที่เดิมผ่านธนาคารพาณิชย์วิ่งระหว่างช่องธนาคารกลางกับประชาชนตรง ๆ
  const board = h('div', { class: 'lanes no-gate', role: 'img' }, lanes.gov, lanes.people, lanes.cb);
  const pin = h('i', { class: 'pin' });
  const gauge = h('div', { class: 'gauge' }, h('div', { class: 'bar' }, pin), h('p', {}, h('span', {}, 'เงินน้อยไป'), h('span', {}, 'พอดี'), h('span', {}, 'เงินมากไป')),
    h('small', { class: 'model' }, 'แบบจำลองเพื่อการเรียนรู้ · บอกทิศทาง ไม่ใช่ตัวเลขจริง'));
  const stage = h('div', { class: 'turn' });
  const stock = { gov: 6, cb: 6 };   // ธนบัตรที่เห็นในช่องรัฐบาลและธนาคารกลาง
  const shift = (path, n) => {
    if (path?.[0] in stock) stock[path[0]] -= n;
    if (path?.at(-1) in stock) stock[path.at(-1)] += n;
  };
  const spot = { gov: piles.gov, people: piles.people, cb: piles.cb, bank: piles.cb };

  const fillPile = (el, n) => {
    while (el.children.length > n) el.lastChild.remove();
    while (el.children.length < n) el.append(h('i', { class: 'note' }));
  };
  function paint() {
    if (board.classList.contains('blind')) {   // ยังไม่วินิจฉัย ไม่บอกใบ้จากภาพ
      lanes.people.style.flexGrow = 1.6;
      fillPile(piles.people, 10);
      mood.textContent = 'อ่านข้อมูลแล้วบอกภาวะ';
      mood.className = 'mood';
      board.setAttribute('aria-label', 'ช่องรัฐบาล ประชาชน และธนาคารกลาง ยังไม่เปิดสถานการณ์');
      return;
    }
    const v = Math.max(-5, Math.min(5, level));
    // (ครูทัก 20 ธ.ค.) ฝืด ช่องกลางต้องแคบชัด เฟ้อ กว้างชัด: −4 ≈ ครึ่งของช่องอื่น · 0 = 1.6 เท่า · +4 ≈ 2.7 เท่า
    lanes.people.style.flexGrow = Math.max(0.55, 1.6 + v * 0.28);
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
    path = path?.map((id) => (id === 'bank' ? 'cb' : id)).filter((id, i, a) => id !== a[i - 1]);
    if (!path || path.length < 2 || still()) return;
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

  const head = (s) => h('div', { class: 'tool' }, s.icon && h('img', { src: art(s.icon), alt: '', width: 48, height: 48 }),
    h('div', {}, h('b', { class: 'tag' }, s.tag), h('h2', {}, s.prompt), s.facts && h('ul', { class: 'news-facts' }, s.facts.map((f) => h('li', {}, f)))));
  const stepNo = (s) => s.round.steps.findIndex((x) => x.prompt === s.prompt) + 1;

  function turn(n, tried = new Set()) {
    const s = steps[n];
    if (s.first && !tried.size) level = s.round.start;
    board.classList.toggle('blind', Boolean(s.blind));
    paint();
    if (s.duo) return duo(n);
    Object.entries(lanes).forEach(([id, el]) => el.classList.toggle('now', id === s.who));
    stage.replaceChildren(head(s),
      h('div', { class: 'opts' }, s.options.map((o) => h('button', { type: 'button', class: `opt${tried.has(o) ? ' no' : ''}`, disabled: tried.has(o), onclick: () => choose(n, o, tried) }, o.text))));
    if (n > 0 || tried.size) api.ready(tried.size ? '' : stage.textContent);   // ลองใหม่ไม่ต้องอ่านโจทย์ซ้ำ
  }

  // เลือกสองฝ่ายในหน้าเดียว: ฝ่ายละหนึ่งข้อ แล้วยืนยันคู่ ฝ่ายที่ถูกแล้วคงไว้เมื่อลองใหม่
  function duo(n, keep = {}, retry = false) {
    const s = steps[n];
    const picked = { ...keep };
    Object.entries(lanes).forEach(([id, el]) => el.classList.toggle('now', s.sides.some((x) => x.who === id)));
    const ok = h('button', { type: 'button', class: 'btn', onclick: () => confirmDuo(n, picked) }, 'ยืนยันคู่มาตรการ');
    const groups = s.sides.map((side) => {
      const btns = side.options.map((o) => h('button', { type: 'button', class: 'opt', 'aria-pressed': String(picked[side.who] === o), onclick: () => {
        picked[side.who] = o;
        btns.forEach((b, i) => b.setAttribute('aria-pressed', String(side.options[i] === o)));
        ok.disabled = s.sides.some((x) => !picked[x.who]);
      } }, o.text));
      return h('div', { class: 'side' }, h('p', { class: 'lbl' }, PLACES[side.who][0]), h('div', { class: 'opts' }, btns));
    });
    ok.disabled = s.sides.some((x) => !picked[x.who]);
    stage.replaceChildren(head(s), ...groups, ok);
    if (n > 0 || retry) api.ready(retry ? '' : stage.textContent);
  }

  async function confirmDuo(n, picked) {
    const s = steps[n];
    const chosen = s.sides.map((x) => picked[x.who]);
    const good = chosen.every((o) => o.good);
    api.record(`${s.round.name}-${stepNo(s)}-${chosen.map((o) => o.id).join('+')}`, good);
    const last = n + 1 === steps.length;
    if (!good) {
      wrongs += 1;
      shake(board);
      api.sound(false);
      const keep = Object.fromEntries(s.sides.filter((x) => picked[x.who].good).map((x) => [x.who, picked[x.who]]));
      const again = h('button', { type: 'button', class: 'btn', onclick: () => duo(n, keep, true) }, 'ลองใหม่');
      stage.replaceChildren(
        h('p', { class: 'picked' }, `เลือก: ${chosen.map((o) => o.text).join(' + ')}`),
        h('div', { class: 'verdict bad' }, icon('back', 24), h('div', {},
          ...chosen.filter((o) => !o.good).map((o) => h('p', {}, o.result)), s.hint && h('p', {}, s.hint))),
        again);
      again.focus({ preventScroll: true });
      return again.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    stage.replaceChildren(h('p', { class: 'picked' }, `เลือก: ${chosen.map((o) => o.text).join(' + ')}`));
    writeThen(stage, s.round.write, api, async () => {
      board.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      for (const o of chosen) {   // แยกเป็นสองการเคลื่อนเงิน ทีละฝ่าย
        Object.entries(lanes).forEach(([id, el]) => el.classList.toggle('now', id === s.sides.find((x) => picked[x.who] === o).who));
        await run(o.path);
        level += o.move ?? 0;
        shift(o.path, 2);
        paint();
      }
      // ด่านสุดท้ายให้อ่านผลก่อน แล้วจึงกดจบ (หน้าต่างเฉลยจะไม่บังผล)
      const go = h('button', { type: 'button', class: 'btn', onclick: () => (last ? (go.remove(), api.done({ correct: true, clean: wrongs === 0 })) : turn(n + 1)) },
        last ? 'จบภารกิจ' : steps[n + 1]?.first ? 'ด่านต่อไป' : 'ไปต่อ');
      stage.replaceChildren(
        h('div', { class: 'verdict good' }, icon('check', 24), h('div', {}, ...chosen.map((o) => h('p', {}, o.result)))),
        s.round.extra ? h('p', { class: 'mut extra' }, `คิดต่อ (ไม่บังคับ): ${s.round.extra}`) : '', go);
      if (last) board.classList.add('win');
      api.sound(true);
      go.focus({ preventScroll: true });
      go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  async function choose(n, o, tried) {
    const s = steps[n];
    const good = Boolean(o.good);
    api.record(`${s.round.name}-${stepNo(s)}-${o.id}`, good);
    if (good && s.blind) board.classList.remove('blind');   // วินิจฉัยถูกแล้ว เปิดภาพสถานการณ์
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
