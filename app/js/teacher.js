import {L} from './lang.js';
import { h } from './ui.js';
import { DEMO } from './config.js';

// โหมดครูทดลอง: มีเฉพาะตอนเปิดจากคอมของครู (localhost หรือ Wi-Fi ในบ้าน/โรงเรียน) เว็บจริงของนักเรียนไม่มี
export const isTrial = !DEMO && /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);

// ใช้ได้โดยไม่เข้าสู่ระบบ: คอมของครู หรือรุ่นเดโม
export const guest = isTrial || DEMO;
export const guestName = () => (DEMO ? L('ผู้ทดลอง', 'Guest') : L('ครูทดลอง', 'Teacher preview'));

let bar = null;
let hidden = false;

// actions = [[ข้อความ, ฟังก์ชัน], ...] วาดใหม่ทุกครั้งที่เปลี่ยนขั้น
export function trialBar(actions) {
  bar?.remove();
  if (!isTrial || hidden) return;   // รุ่นเดโมใช้เหมือนนักเรียนจริง ไม่มีทางลัด
  bar = h('div', { class: 'trial', role: 'group', 'aria-label': L('ปุ่มสำหรับครูทดลอง','Teacher controls') },
    h('span', {}, L('ครู','Teacher')),
    actions.map(([text, fn]) => h('button', { type: 'button', onclick: fn }, text)),
    h('button', { type: 'button', 'aria-label': L('ซ่อนแถบนี้จนกว่าจะรีเฟรช','Hide until reload'), onclick: () => { hidden = true; bar.remove(); } }, L('ซ่อน','Hide')));
  document.body.prepend(bar);
}
