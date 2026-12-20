// กราฟปริมาณเงินของประเทศสมมติ (EP.03): ข้อมูลตั้งต้น ตัวเลขแยก และแท่งซ้อน "เงินสด + เงินฝาก"
// ใช้กับ number (q.data, field.reveal) และ tiers (q.data, step.reveal) ตามแผน V2.2
// ทุกแท่งใช้แกนเดียวกัน มีป้ายตัวเลขและหน่วยบนแท่ง อ่านได้โดยไม่ต้องดูสี
import { h } from '../ui.js';

const NS = 'http://www.w3.org/2000/svg';
const fmt = (n) => Number(n).toLocaleString('en-US');
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  kids.forEach((k) => el.append(k));
  return el;
};
const text = (attrs, value) => svg('text', attrs, document.createTextNode(value));

// ตัวเลขแยก: [{ label, value }] ไม่มีแท่ง ไม่บอกยอดรวม (ให้นักเรียนคิดเอง)
function numbers({ title, rows, unit }) {
  return h('div', { class: 'mc-nums' },
    title && h('p', { class: 'mc-title' }, title),
    h('dl', {}, rows.map((r) => h('div', { class: `mc-num ${r.kind ?? ''}` }, h('dt', {}, r.label), h('dd', {}, fmt(r.value), h('small', {}, ` ${unit}`))))));
}

// แท่งซ้อน: bars = [{ stage, cash, deposit }] ล่าง = เงินสด บน = เงินฝาก บนสุด = ยอดรวม
function bars({ title, bars: list, unit, max }) {
  const top = max ?? Math.max(...list.map((b) => b.cash + b.deposit));
  const W = 320, H = 230, left = 44, base = 196, room = 150;
  const step = (W - left - 8) / list.length;
  const bw = Math.min(64, step * 0.56);
  const y = (v) => base - (v / top) * room;
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mc-svg', role: 'img', 'aria-hidden': 'true' });
  // แกนเดียว: 0 กลาง และค่าสูงสุด
  [0, top / 2, top].forEach((v) => {
    g.append(svg('line', { x1: left, x2: W - 4, y1: y(v), y2: y(v), class: v ? 'mc-grid' : 'mc-axis' }));
    g.append(text({ x: left - 6, y: y(v) + 4, class: 'mc-tick', 'text-anchor': 'end' }, fmt(v)));
  });
  list.forEach((b, i) => {
    const x = left + step * i + (step - bw) / 2;
    const cx = x + bw / 2;
    const total = b.cash + b.deposit;
    g.append(svg('rect', { x, y: y(b.cash), width: bw, height: base - y(b.cash), class: 'mc-cash', rx: 3 }));
    g.append(svg('rect', { x, y: y(total), width: bw, height: y(b.cash) - y(total), class: 'mc-dep', rx: 3 }));
    g.append(text({ x: cx, y: (y(b.cash) + base) / 2 + 4, class: 'mc-in mc-in-cash', 'text-anchor': 'middle' }, fmt(b.cash)));
    g.append(text({ x: cx, y: (y(total) + y(b.cash)) / 2 + 4, class: 'mc-in', 'text-anchor': 'middle' }, fmt(b.deposit)));
    g.append(text({ x: cx, y: y(total) - 7, class: 'mc-total', 'text-anchor': 'middle' }, `รวม ${fmt(total)}`));
    g.append(text({ x: cx, y: base + 18, class: 'mc-stage', 'text-anchor': 'middle' }, b.stage));
  });
  // คำบรรยายที่อ่านได้ครบโดยไม่ต้องดูกราฟ (โปรแกรมอ่านหน้าจอใช้ข้อความนี้)
  const lines = list.map((b) => `${b.stage}: เงินสด ${fmt(b.cash)} + เงินฝาก ${fmt(b.deposit)} = ${fmt(b.cash + b.deposit)} ${unit}`);
  return h('figure', { class: 'mc-bars' },
    title && h('figcaption', { class: 'mc-title' }, title),
    h('div', { class: 'mc-key', 'aria-hidden': 'true' },
      h('span', {}, h('i', { class: 'mc-cash' }), 'เงินสด (ล่าง)'), h('span', {}, h('i', { class: 'mc-dep' }), 'เงินฝาก (บน)'), h('span', { class: 'mc-unit' }, `หน่วย: ${unit}`)),
    g,
    h('ul', { class: 'mc-read' }, lines.map((t) => h('li', {}, t))));
}

export function moneyChart(spec) {
  if (!spec) return null;
  const el = spec.kind === 'bars' ? bars(spec) : numbers(spec);
  el.classList.add('money-chart');
  return el;
}

// ข้อสุดท้ายที่มีกราฟ: ให้เห็นกราฟก่อน แล้วแตะ "ไปต่อ" จึงขึ้นหน้าต่างผลตอบ (ไม่ให้หน้าต่างบังกราฟ)
export function showThen(where, spec, go) {
  const chart = moneyChart(spec);
  if (!chart) return go();
  const btn = h('button', { type: 'button', class: 'btn mc-go' }, 'ดูกราฟแล้ว ไปต่อ');
  btn.onclick = () => { btn.remove(); go(); };
  where.append(chart, btn);
  chart.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return null;
}
