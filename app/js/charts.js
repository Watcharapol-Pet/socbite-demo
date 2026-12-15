// กราฟของแดชบอร์ดครู วาดเป็น SVG ในเครื่อง รับเฉพาะตัวเลข ข้อความจากชีตไม่ผ่านไฟล์นี้
import { h } from './ui.js';

const svg = (w, hgt, body, cls) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 ${w} ${hgt}" aria-hidden="true">${body}</svg>`;
  return t.content.firstChild;
};
const r1 = (n) => Math.round(n * 10) / 10;

// วงแหวน: parts = [[จำนวน, ชื่อคลาสสี], ...] เว้นช่องเล็กระหว่างส่วน
export function ring(parts, total, size = 132, thick = 15) {
  const r = (size - thick) / 2;
  const round = 2 * Math.PI * r;
  const live = parts.filter(([n]) => n > 0);
  const gap = live.length > 1 ? 3 : 0;
  let at = 0;
  const arc = live.map(([n, cls]) => {
    const len = (round * n) / (total || 1);
    const out = `<circle class="${cls}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${thick}" stroke-dasharray="${r1(Math.max(1, len - gap))} ${r1(round)}" stroke-dashoffset="${r1(-at)}"/>`;
    at += len;
    return out;
  }).join('');
  return svg(size, size, `<g fill="none" transform="rotate(-90 ${size / 2} ${size / 2})"><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${thick}"/>${arc}</g>`, 'ring');
}

// ระดับสี 0-4 ของเปอร์เซ็นต์ ใช้ในตารางสี
export const shade = (p) => (p == null ? 'none' : `h${Math.min(4, Math.floor(p / 20))}`);

// แตะหรือลากนิ้วบนกราฟ แล้วบอกค่าของช่องนั้น
function touch(box, n, start, label, pick) {
  const bs = Array.from({ length: n }, (_, i) => h('button', { type: 'button', tabindex: i === start ? '0' : '-1', 'aria-label': label(i), onclick: () => go(i), onfocus: () => go(i) }));
  const go = (i) => {
    bs.forEach((b, k) => { b.classList.toggle('at', k === i); b.tabIndex = k === i ? 0 : -1; });
    pick(i);
  };
  const row = h('div', { class: 'taps', role: 'group', 'aria-label': 'เลื่อนดูค่าในกราฟ',
    onpointermove: (e) => { if (!e.buttons && e.pointerType !== 'mouse') return; const r = row.getBoundingClientRect(); go(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); },
    onkeydown: (e) => { const i = bs.indexOf(document.activeElement) + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? 0); if (bs[i] && bs[i] !== document.activeElement) { e.preventDefault(); bs[i].focus(); } } }, bs);
  box.append(row);
  go(start);
}

// กราฟพื้นที่: จำนวนคนที่ยังเดินต่อในแต่ละคลิป
export function area(values, max, start, label, pick) {
  const W = 320; const H = 128; const top = 8; const n = values.length;
  const x = (i) => r1(((i + 0.5) * W) / n);
  const y = (v) => r1(top + (H - top) * (1 - v / (max || 1)));
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  const grid = [0, 0.5, 1].map((k) => `<line class="grid" x1="0" x2="${W}" y1="${y(max * k)}" y2="${y(max * k)}"/>`).join('');
  const dot = svg(W, H, `${grid}<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6ff00" stop-opacity=".42"/><stop offset="1" stop-color="#b6ff00" stop-opacity=".03"/></linearGradient></defs><path d="${line}L${x(n - 1)} ${H}L${x(0)} ${H}Z" fill="url(#fill)"/><path class="stroke" d="${line}"/><line class="cross" y1="0" y2="${H}"/><circle class="dot" r="5"/>`, 'plot');
  const box = h('div', { class: 'chart area' }, dot);
  const cross = dot.querySelector('.cross');
  const mark = dot.querySelector('.dot');
  touch(box, n, start, label, (i) => {
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
    mark.setAttribute('cx', x(i)); mark.setAttribute('cy', y(values[i]));
    pick(i);
  });
  return box;
}

// กราฟกระจายคะแนนสองชั้น แกนเดียวกัน: ก่อนเรียนอยู่บน หลังเรียนอยู่ล่าง เส้นประคือค่าเฉลี่ย
export function spread(rows, of, label, pick) {
  const n = of + 1; const W = 320; const R = 62; const top = 14;
  const col = W / n;
  const body = rows.map(({ scores, cls, avg }, k) => {
    const count = Array(n).fill(0);
    scores.forEach((s) => { count[s] += 1; });
    const max = Math.max(1, ...count);   // แต่ละแถวเทียบกับยอดของตัวเอง เพราะคนสอบไม่เท่ากัน
    const base = k * (R + top) + top + R;
    const bars = count.map((c, i) => { if (!c) return ''; const t = Math.max(3, (c / max) * R); const w = Math.max(3, col - 2); const c1 = Math.min(3, w / 2, t); const x0 = i * col + (col - w) / 2; return `<path class="${cls}" d="M${r1(x0)} ${base}v${r1(-(t - c1))}q0 ${-c1} ${c1} ${-c1}h${r1(w - 2 * c1)}q${c1} 0 ${c1} ${c1}v${r1(t - c1)}z"/>`; }).join('');
    const at = avg == null ? '' : `<line class="avg" x1="${r1((avg + 0.5) * col)}" x2="${r1((avg + 0.5) * col)}" y1="${base - R - 8}" y2="${base}"/>`;
    return `${bars}<line class="grid" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${at}`;
  }).join('');
  const box = h('div', { class: 'chart' }, svg(W, rows.length * (R + top) + 2, body, 'plot'));
  touch(box, n, Math.round(rows[rows.length - 1].avg ?? 0), label, pick);
  return box;
}

// จุดก่อนและหลังบนเส้นเดียวกัน เห็นระยะที่เปลี่ยนทันที
export function shift(a, b) {
  const lo = Math.min(a ?? b, b ?? a);
  return h('div', { class: 'shift', 'aria-hidden': 'true' }, a != null && b != null && h('i', { class: 'gap', style: `left:${lo}%;width:${Math.abs(a - b)}%` }),
    a != null && h('i', { class: 'was', style: `left:${a}%` }), b != null && h('i', { class: 'now', style: `left:${b}%` }));
}
