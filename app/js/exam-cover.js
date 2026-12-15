// ปกแบบทดสอบ วาดเป็นเวกเตอร์: กระดาษคำตอบ ดินสอ นาฬิกาจับเวลา
// ก่อนเรียน = เพิ่งเริ่มฝนข้อแรก · หลังเรียน = ฝนครบและมีตราผ่าน
import { h } from './ui.js';

const ROWS = 6;
const PICK = [1, 3, 0, 2, 1, 3];   // ช่องที่ฝนในภาพ ไม่เกี่ยวกับเฉลยจริง

function sheet(post) {
  const rows = Array.from({ length: ROWS }, (_, r) => {
    const y = 62 + r * 23;
    const on = post || r === 0;
    const dots = [0, 1, 2, 3].map((c) => `<circle cx="${52 + c * 25}" cy="${y}" r="8" ${on && c === PICK[r] ? 'fill="#1c2413"' : 'fill="none" stroke="#a9b39d" stroke-width="1.8"'}/>`).join('');
    return `<text x="21" y="${y + 4.5}" font-size="12" font-weight="700" fill="#5c6653" text-anchor="middle">${r + 1}</text>${dots}`;
  }).join('');
  return `<g transform="translate(196 24) rotate(6 75 110)">
    <rect x="7" y="9" width="150" height="214" rx="13" fill="#000" opacity=".35"/>
    <rect x="-7" y="5" width="150" height="214" rx="13" fill="#c9d1bd" transform="rotate(-5 75 110)"/>
    <rect width="150" height="214" rx="13" fill="#fbfcf7"/>
    <path d="M13 0h124a13 13 0 0 1 13 13v25H0V13A13 13 0 0 1 13 0Z" fill="#b6ff00"/>
    <rect x="14" y="11" width="66" height="7" rx="3.500" fill="#1c2413"/><rect x="14" y="23" width="42" height="5" rx="2.500" fill="#1c2413" opacity=".45"/>
    <rect x="112" y="9" width="25" height="21" rx="5" fill="#1c2413"/><path d="m118 19 5 5 8-9" fill="none" stroke="#b6ff00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${rows}</g>`;
}

const pencil = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  <path d="M0 0 9-19H-9Z" fill="#f3d9b0"/><path d="M0 0 3.300-7h-6.600Z" fill="#1c2413"/>
  <path d="M-9-19h6v-74h-6z" fill="#8fc800"/><path d="M-3-19h6v-74h-6z" fill="#b6ff00"/><path d="M3-19h6v-74H3z" fill="#7dae00"/>
  <path d="M-9-93H9v-9H-9z" fill="#dfe5d6"/><path d="M-9-102H9v-7a7 7 0 0 0-7-7h-4a7 7 0 0 0-7 7z" fill="#ff8f8f"/></g>`;

const watch = `<g transform="translate(176 196)">
  <rect x="-6" y="-50" width="12" height="11" rx="3" fill="#dfe5d6"/><rect x="-11" y="-55" width="22" height="9" rx="4" fill="#f7f9f2"/>
  <rect x="24" y="-38" width="12" height="9" rx="4" fill="#dfe5d6" transform="rotate(45 30 -34)"/>
  <circle r="40" fill="#f7f9f2"/><circle r="32" fill="#171c12"/><path d="M0 0V-32A32 32 0 0 1 27.700 16Z" fill="#b6ff00"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => `<path d="M0-28.500v${k % 3 ? 3 : 6}" stroke="#f7f9f2" stroke-width="2" stroke-linecap="round" transform="rotate(${k * 30})"/>`).join('')}
  <g class="hand"><path d="M0 6V-23" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/></g><circle r="4.500" fill="#fff"/></g>`;

const seal = `<g transform="translate(318 206) rotate(-9)"><circle r="33" fill="#171c12"/><circle r="28" fill="none" stroke="#b6ff00" stroke-width="2.500" stroke-dasharray="4 4"/><path d="m0-17 5.200 10.600 11.700 1.700-8.500 8.200 2 11.600L0 8.600-10.400 14.100l2-11.600-8.500-8.200 11.700-1.700Z" fill="#b6ff00"/></g>`;

export function examCover(kind) {
  const post = kind === 'post';
  const art = document.createElement('template');
  art.innerHTML = `<svg viewBox="0 0 358 280" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <g fill="#b6ff00" opacity=".07">${[0, 1, 2, 3, 4, 5, 6, 7].map((c) => [0, 1, 2, 3, 4, 5].map((r) => `<circle cx="${18 + c * 26}" cy="${146 + r * 24}" r="6"/>`).join('')).join('')}</g>
    ${sheet(post)}${watch}${post ? seal : ''}${post ? '' : pencil(276, 94, 33)}</svg>`;
  return h('section', { class: `cover test-cover ${kind}` }, art.content.firstChild,
    h('div', {}, h('h1', {}, h('small', {}, 'แบบทดสอบ'), post ? 'หลังเรียน' : 'ก่อนเรียน'), h('p', {}, post ? 'มาดูกันว่าเก่งขึ้นแค่ไหน' : 'ตอบเท่าที่รู้ ยังไม่เคยเรียนก็ไม่เป็นไร')));
}
