// ควิซแบบเรียงลำดับ กรอกตัวเลข แตะบนภาพ เลือกภาพ และสวมบทบาท
// รับ (ข้อ, api) เหมือนแบบอื่นใน quiz.js · ทุกแบบตอบผิดแล้วลองใหม่ได้จนกว่าจะถูก
import { h, icon, scene } from '../ui.js';
import { mark, shake, shuffle } from './quiz-kit.js';
import { moneyChart, showThen } from './quiz-chart.js';

// เรียงลำดับ: items เรียงตามลำดับที่ถูกในไฟล์เนื้อหา หน้าจอสลับให้เอง
export function order(q, api) {
  let at = 0;
  let wrongs = 0;
  const waiting = h('li', { class: 'next' });
  const chain = h('ol', { class: 'chain' }, waiting);
  const paint = () => waiting.replaceChildren(h('span', { class: 'num' }, at + 1), at ? 'แล้วเกิดอะไรต่อ?' : 'เริ่มจากอะไร?');

  const tap = (it, btn) => {
    const correct = it === q.items[at];
    api.record(`${at + 1}-${it.id}`, correct);
    if (!correct) {
      wrongs += 1;
      shake(btn);
      return api.hint(q.items[at].hint);
    }
    waiting.before(h('li', {}, h('span', { class: 'num' }, at + 1), it.text));
    btn.remove();
    at += 1;
    if (at < q.items.length) { paint(); return api.hint(''); }
    waiting.remove();
    left.remove();
    api.done({ correct: true, clean: wrongs === 0 });
  };

  let mixed = shuffle(q.items);
  while (mixed.every((it, i) => it === q.items[i])) mixed = shuffle(q.items);
  const left = h('div', { class: 'steps-left' }, mixed.map((it) => {
    const b = h('button', { type: 'button', class: 'opt', onclick: () => tap(it, b) }, it.text);
    return b;
  }));
  paint();
  return h('div', { class: 'order' }, chain, left);
}

// กรอกตัวเลข: ทีละช่อง hints[0] ใช้ตอนผิดครั้งแรก hints[1] ใช้ตั้งแต่ครั้งที่สอง
export function number(q, api) {
  let wrongs = 0;
  const box = h('div', { class: 'numbers' }, moneyChart(q.data) ?? '');

  function field(n) {
    const f = q.fields[n];
    let misses = 0;
    const input = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 9, id: `${q.id}-${n}` });
    // ขอความช่วยเหลือ: ตอบผิดครบ 2 ครั้ง ขึ้นตัวเลือกให้แตะแทนการพิมพ์ (field.choices)
    let helped = null;
    const offer = () => {
      if (helped || !f.choices || misses < 2) return;
      helped = h('div', { class: 'opts num-help' }, f.choices.map((c) => h('button', { type: 'button', class: 'opt', onclick: () => { input.value = String(c); form.requestSubmit(); } }, `${Number(c).toLocaleString('en-US')} ${f.unit}`)));
      form.append(h('p', { class: 'mut num-help-say' }, 'เลือกจากตัวเลือกได้'), helped);
    };
    const submit = (e) => {
      e.preventDefault();
      const typed = input.value.replace(/[๐-๙]/g, (d) => d.charCodeAt(0) - 0x0E50).replace(/[,\s]/g, '');
      if (!/^\d+$/.test(typed)) { api.hint('พิมพ์เป็นตัวเลขเท่านั้น'); return input.focus(); }
      const correct = Number(typed) === f.answer;
      api.record(`${n + 1}-${typed}`, correct);
      if (!correct) {
        wrongs += 1;
        misses += 1;
        shake(input);
        api.hint(f.hints[Math.min(misses, f.hints.length) - 1]);
        offer();
        return input.select();
      }
      form.replaceWith(h('p', { class: 'solved' }, icon('check', 22), h('span', {}, f.label, ' ', h('b', {}, `${f.answer.toLocaleString('en-US')} ${f.unit}`),
        f.work && h('small', { class: 'num-work' }, 'วิธีคิด: ', f.work))));   // (ครูสั่ง 20 ธ.ค. 2569) บอกว่าตัวเลขมาจากไหน
      if (n + 1 === q.fields.length) return showThen(box, f.reveal, () => api.done({ correct: true, clean: wrongs === 0 }));
      if (f.reveal) box.append(moneyChart(f.reveal));
      api.hint('');
      field(n + 1);
    };
    const form = h('form', { class: 'card number', onsubmit: submit },
      h('label', { for: `${q.id}-${n}` }, f.label),
      h('div', { class: 'row' }, input, h('span', { class: 'unit' }, f.unit), h('button', { class: 'btn' }, 'ตอบ')));
    box.append(form);
  }

  field(0);
  return box;
}

// แตะบนภาพ: spots บอกตำแหน่งเป็นร้อยละของภาพ asks ถามทีละคำถามบนภาพเดิม
export function spot(q, api) {
  let at = 0;
  let wrongs = 0;
  const ask = h('p', { class: 'card', 'aria-live': 'polite' });
  const paint = () => ask.replaceChildren(h('small', {}, `คำถามที่ ${at + 1} จาก ${q.asks.length}`), q.asks[at].text);
  const buttons = q.spots.map((s) => {
    const b = h('button', { type: 'button', 'aria-label': s.label, style: `left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${s.h}%${s.radius ? `;border-radius:${s.radius}px` : ''}`, onclick: () => tap(s, b) });
    return b;
  });
  function tap(s, btn, pressed = btn) {   // btn = กรอบบนภาพ · pressed = ปุ่มที่นักเรียนกดจริง (บนภาพหรือปุ่มข้อความ)
    const { spot: answer, hint } = q.asks[at];
    const correct = s.id === answer;
    api.record(`${at + 1}-${s.id}`, correct);
    if (!correct) {
      wrongs += 1;
      shake(pressed);
      return api.hint(hint);
    }
    buttons.forEach((b) => b.classList.toggle('ok', b === btn));
    at += 1;
    if (at < q.asks.length) { paint(); return api.hint(''); }
    buttons.forEach((b) => { b.disabled = true; });
    texts.forEach((b) => { b.disabled = true; });
    ask.remove();
    api.done({ correct: true, clean: wrongs === 0 });
  }
  // q.textButtons: ปุ่มข้อความใต้ภาพ ใช้แทนการแตะบนภาพได้ ตอบถูกจะไฮไลต์กรอบบนภาพ
  const texts = q.textButtons ? q.spots.map((s, k) => {
    const t = h('button', { type: 'button', class: 'opt', onclick: () => tap(s, buttons[k], t) }, s.text ?? s.label);   // s.text: ข้อความสั้นบนปุ่ม (เช่น ตัวเลขอย่างเดียว ไม่บอกชื่อยอด)
    return t;
  }) : [];
  paint();
  return h('div', { class: 'spot' }, ask, h('div', { class: 'spot-pic' }, h('img', { src: scene(q.image), alt: q.imageAlt ?? '', width: 1080, height: 540 }), buttons),
    texts.length ? h('div', { class: 'opts' }, texts) : '');
}

// เลือกภาพ: ตัวเลือกเป็นภาพพร้อมคำบรรยาย
export function pick(q, api) {
  let wrongs = 0;
  const all = shuffle(q.options).map((o) => {
    const b = h('button', { type: 'button', class: 'opt', onclick: () => tap(o, b) },
      h('img', { src: scene(o.image), alt: '', width: 540, height: 360 }), h('span', {}, o.text));
    return b;
  });
  function tap(o, btn) {
    const correct = o.id === q.answer;
    api.record(o.id, correct);
    mark(btn, correct ? 'ok' : 'no');
    btn.disabled = true;
    if (!correct) { wrongs += 1; return api.hint(o.feedback); }
    all.forEach((b) => { b.disabled = true; });
    api.done({ correct: true, clean: wrongs === 0 });
  }
  return h('div', { class: 'picks' }, all);
}

// สวมบทบาท: ทุกทางเลือกมีผลต่อเข็มเศรษฐกิจ เลือกพลาดแล้วเห็นผลก่อน จึงย้อนเวลาไปเลือกใหม่
// gauge: -3 ซบเซา ถึง 3 ร้อนแรง · move ของตัวเลือก = เข็มขยับเท่าไร · good = ทางที่ไปต่อได้
export function role(q, api) {
  let level = q.start;
  let wrongs = 0;
  const pin = h('i', { class: 'pin' });
  const gauge = h('div', { class: 'card gauge', role: 'img' }, h('div', { class: 'bar' }, pin), h('p', {}, h('span', {}, 'ซบเซา'), h('span', {}, 'สมดุล'), h('span', {}, 'ร้อนแรง')));
  const stage = h('div', { class: 'role turn' });
  const set = (v) => {
    const at = Math.max(-3, Math.min(3, v));
    pin.style.setProperty('--at', `${6 + ((at + 3) / 6) * 88}%`);
    gauge.setAttribute('aria-label', `เข็มเศรษฐกิจ: ${at < -0.5 ? 'ซบเซา' : at > 0.5 ? 'ร้อนแรง' : 'สมดุล'}`);
  };

  function turn(n, tried = new Set()) {
    const s = q.steps[n];
    if (s.level != null && !tried.size) level = s.level;   // เวลาผ่านไป สถานการณ์เปลี่ยน
    set(level);
    const img = s.image && h('img', { class: 'scene', src: scene(s.image), alt: '' });
    const show = () => {
      stage.replaceChildren(...[
        img,
        h('h2', {}, s.prompt),
        h('div', { class: 'opts' }, s.options.map((o) => h('button', { type: 'button', class: `opt${tried.has(o) ? ' no' : ''}`, disabled: tried.has(o), onclick: () => choose(n, o, tried) }, o.text))),
      ].filter(Boolean));
      if (n > 0 || tried.size) api.ready(tried.size ? '' : stage.textContent);   // ลองใหม่ไม่ต้องอ่านโจทย์ซ้ำ
    };
    // รอภาพโหลดก่อนค่อยวางโจทย์ ไม่ให้ตัวหนังสือทับภาพแล้วกระโดดลง (ภาพแต่ละไฟล์สัดส่วนไม่เท่ากัน)
    if (img && !img.complete) img.decode().catch(() => {}).then(show); else show();
  }

  function choose(n, o, tried) {
    api.record(`${n + 1}-${o.id}`, Boolean(o.good));
    set(level + (o.move ?? 0));
    if (!o.good) { wrongs += 1; tried.add(o); } else level += o.move ?? 0;
    const last = n + 1 === q.steps.length;
    const next = h('button', { type: 'button', class: 'btn', onclick: () => (o.good ? turn(n + 1) : turn(n, tried)) }, o.good ? 'ไปต่อ' : q.gauge === false ? 'ลองใหม่' : 'ย้อนเวลา ลองใหม่');
    stage.replaceChildren(
      h('p', { class: 'picked' }, `เลือก: ${o.text}`),
      h('div', { class: `verdict ${o.good ? 'good' : 'bad'}` }, icon(o.good ? 'check' : 'back', 24), h('p', {}, o.result)),
      ...(o.good && last ? [] : [next]));
    if (o.good && last) return api.done({ correct: true, clean: wrongs === 0 });
    api.sound(o.good);
    next.focus({ preventScroll: true });
  }

  q.steps.forEach((s) => { if (s.image) new Image().src = scene(s.image); });   // โหลดภาพทุกขั้นไว้ก่อน
  turn(0);
  return h('div', { class: 'role' }, q.gauge !== false && gauge, stage);
}
