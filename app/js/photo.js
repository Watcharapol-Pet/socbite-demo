// เลือกส่วนของรูปที่ต้องการ (ลากเลื่อน ซูม) แล้วย่อจนเล็กพอเก็บในช่องเดียวของชีต
import { h } from './ui.js';

const WORK = 2000;    // ย่อรูปใหญ่จากกล้องก่อน จะได้ลากลื่น
const ZOOM = 4;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function canvas(w, hh) {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(hh));
  return el;
}

async function open(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, WORK / Math.max(img.width, img.height));
  const el = canvas(img.width * k, img.height * k);
  const ctx = el.getContext('2d');
  ctx.fillStyle = '#fff';   // เผื่อรูปพื้นใส
  ctx.fillRect(0, 0, el.width, el.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, el.width, el.height);
  return el;
}

function pack(img, rect, size, max) {
  for (const part of [1, 0.8, 0.62]) {
    const el = canvas(size.w * part, size.h * part);
    const ctx = el.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, ...rect, 0, 0, el.width, el.height);
    for (let q = 0.85; q > (part < 0.7 ? 0.2 : 0.45); q -= 0.1) {
      const url = el.toDataURL('image/jpeg', q);
      if (url.length <= max) return url;
    }
  }
  throw new Error('ย่อรูปไม่ได้');
}

// size = ขนาดผลลัพธ์ { w, h } สัดส่วนเดียวกับพื้นที่ที่แสดงจริง · คืนรูปที่ตัดแล้ว หรือ null ถ้ายกเลิก
export async function crop(file, { size, max, round = false, title }) {
  const img = await open(file);
  const fit = Math.min(img.width / size.w, img.height / size.h);
  let zoom = 1;
  let cx = img.width / 2;
  let cy = round && img.height > img.width ? img.height * 0.42 : img.height / 2;   // รูปแนวตั้ง หน้าคนมักอยู่ค่อนบน

  const view = canvas(size.w, size.h);
  view.tabIndex = 0;
  view.setAttribute('role', 'img');
  view.setAttribute('aria-label', 'ลากเพื่อเลื่อนรูป หรือกดปุ่มลูกศร');
  const ctx = view.getContext('2d');
  const bar = h('input', { type: 'range', min: '1', max: String(ZOOM), step: '0.01', value: '1', 'aria-label': 'ซูมรูป', oninput: () => set(Number(bar.value)) });

  const part = () => [(size.w * fit) / zoom, (size.h * fit) / zoom];
  const rect = () => { const [w, hh] = part(); return [cx - w / 2, cy - hh / 2, w, hh]; };
  function draw() {
    const [w, hh] = part();
    cx = clamp(cx, w / 2, img.width - w / 2);
    cy = clamp(cy, hh / 2, img.height - hh / 2);
    ctx.drawImage(img, ...rect(), 0, 0, view.width, view.height);
  }
  function set(z) { zoom = clamp(z, 1, ZOOM); bar.value = String(zoom); draw(); }
  function move(dx, dy) { const k = part()[0] / view.clientWidth; cx -= dx * k; cy -= dy * k; draw(); }

  // นิ้วเดียวลาก สองนิ้วซูม
  const fingers = new Map();
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  view.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const before = fingers.size === 2 ? gap() : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before) set(zoom * (gap() / before));
    move((e.clientX - was.x) / fingers.size, (e.clientY - was.y) / fingers.size);
  });
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, (e) => fingers.delete(e.pointerId));
  view.addEventListener('wheel', (e) => { e.preventDefault(); set(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
  view.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
    if (step) { e.preventDefault(); move(...step); }
  });

  return new Promise((resolve, reject) => {
    let out = null;
    const use = () => { try { out = pack(img, rect(), size, max); } catch (err) { reject(err); } box.close(); };
    const box = h('dialog', { class: `crop${round ? ' round-crop' : ''}`, 'aria-label': title, onclose: () => { box.remove(); resolve(out); } },
      h('div', {}, h('h2', {}, title), h('p', {}, 'ลากรูปเพื่อเลื่อน ใช้แถบหรือสองนิ้วเพื่อซูม'), h('div', { class: 'frame' }, view),
        h('label', {}, h('span', { 'aria-hidden': 'true' }, 'ซูม'), bar),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn2', onclick: () => box.close() }, 'ยกเลิก'), h('button', { type: 'button', class: 'btn', onclick: use }, 'ใช้รูปนี้'))));
    document.body.append(box);
    draw();
    box.showModal();
  });
}
