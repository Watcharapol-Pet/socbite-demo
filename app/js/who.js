// แถบบอกว่าใครกำลังเรียน คำตอบส่งถึงครูหรือยัง และปุ่มออกจากระบบ
import { h } from './ui.js';
import { mine } from './me.js';
import { account, forget } from './account.js';
import { finishUp, onStatus, wipe } from './sync.js';

const STATUS = { saved: 'บันทึกแล้ว', sending: 'กำลังบันทึก…', waiting: 'รอเน็ตเพื่อส่ง', closed: 'ครูปิดรับข้อมูล', login: 'เข้าสู่ระบบใหม่' };

// รูปโปรไฟล์ ถ้าไม่มีใช้ตัวอักษรแรกของชื่อ (ข้ามสระหน้า)
export function face({ nick, photo }, name, cls = '') {
  if (photo) return h('img', { class: `avatar ${cls}`, src: photo, alt: '', decoding: 'sync', width: 100, height: 100 });
  return h('span', { class: `avatar ${cls}`, 'aria-hidden': 'true' }, (name || nick).replace(/^[เแโใไ]/, '')[0] ?? '?');
}

// ชั้น ตอน เลขที่ · เลขที่เริ่ม 1 ใหม่ในแต่ละตอน บางห้องไม่แบ่งตอน
export const place = ({ room, sec, no }) => `${/^ม\./.test(room) ? 'ชั้น' : 'ห้อง'} ${room}${sec ? ` ตอน ${sec}` : ''} เลขที่ ${no}`;

// left = ไปไหนต่อหลังออกจากระบบ · hello = หน้ารวม: หน้าแรกแสดงคำทักทาย (el) ปุ่มออก (exit) อยู่ท้ายหน้าฉัน
export function whoBar(left, hello = false) {
  const { profile } = account();
  const state = h('span', { class: 'save', role: 'status' });
  const warn = h('p', { class: 'mut', role: 'status' });
  // ปกติไม่ต้องเห็น (ครูสั่ง 20 ธ.ค.): บันทึกแล้ว/กำลังบันทึก ซ่อน · ขึ้นเฉพาะเรื่องที่นักเรียนต้องรู้ (รอเน็ต ครูปิดรับ เข้าสู่ระบบใหม่)
  const off = onStatus((s) => { state.textContent = STATUS[s]; state.dataset.s = s; state.hidden = s === 'saved' || s === 'sending'; });
  const leave = () => { forget(); left(); };
  const out = h('button', { type: 'button', class: hello ? 'btn2' : 'plain', onclick: async () => {
    if (out.dataset.sure) return leave();
    out.disabled = true;
    out.textContent = 'กำลังออก…';
    if (await finishUp()) { wipe(); return leave(); }
    out.disabled = false;
    out.dataset.sure = '1';
    out.textContent = 'ออกเลย';
    (hello ? warn : state).textContent = 'ยังส่งไม่ครบ จะส่งให้เมื่อเธอเข้าใหม่ในเครื่องนี้';
    return null;
  } }, 'ออกจากระบบ');
  const { edit } = mine();
  return {
    el: h('a', { class: 'hello', href: './#me' },
      face(edit, profile.name),
      h('div', {}, h('p', {}, place(profile), ' · ', state), h('h1', {}, `สวัสดี ${edit.nick || profile.name}`))),
    exit: h('div', { class: 'exit' }, warn, out),
    off,
  };
}
