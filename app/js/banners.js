import {L} from './lang.js';
// ป้ายเลื่อนซ้ายขวา: ป้ายแนะนำแอปหน้าเข้าสู่ระบบ (content/banners.json) และป้ายบทเรียนหน้าแรก
import { h, icon, art } from './ui.js';
import { loadBanners } from './content.js';

const STAY = 6000;

function slide(b, i, n) {
  const pos = `ป้ายที่ ${i + 1} จาก ${n}`;
  if (b.image) return h('li', { class: 'slide', 'aria-label': pos }, h('img', { class: 'full', src: `assets/banners/${b.image}`, alt: b.alt ?? '', draggable: 'false' }));
  return h('li', { class: `slide ${b.color ?? 'sunset'}`, 'aria-label': pos },
    h('div', { class: 'words' }, h('h2', {}, b.title), b.text && h('p', {}, b.text)),
    b.covers && h('div', { class: 'covers' }, b.covers.map((ep) => h('img', { src: `assets/covers/ep${ep}-wide.webp`, alt: '', draggable: 'false' }))),
    b.steps && h('ol', { class: 'how' }, b.steps.map((s, k) => h('li', {}, h('span', { class: 'pic' }, h('img', { src: art(s.icon), alt: '', draggable: 'false' }), h('i', { class: 'num' }, k + 1)), s.text))),
    b.lane && h('div', { class: 'route', 'aria-hidden': 'true' }, b.lane.map((a) => h('img', { src: art(a), alt: '', draggable: 'false' }))));
}

// เติมป้ายลงในกล่อง · start = ป้ายแรกที่เห็น · auto = เลื่อนเองจนกว่าจะแตะหรือเริ่มพิมพ์ · loop = ใบสุดท้ายวนกลับใบแรก
export function carousel(root, slides, { start = 0, auto = false, loop = auto, name = 'ป้าย' } = {}) {
  const n = slides.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const row = h('ul', { class: 'row', tabindex: '0' }, slides);
  const dots = slides.map((_, i) => h('button', { type: 'button', 'aria-label': L(`ไป${name}ที่ ${i + 1}`,`Go to ${name} ${i+1}`), onclick: () => { stop(); go(i); } }));
  const arrow = (d, label) => h('button', { type: 'button', class: `icon-btn ${d < 0 ? 'prev' : 'next'}`, 'aria-label': label, onclick: () => { stop(); go((now + d + n) % n); } }, icon('next', 22));
  const prev = arrow(-1, L(`${name}ก่อนหน้า`,`Previous ${name}`));
  const next = arrow(1, L(`${name}ถัดไป`,`Next ${name}`));
  let now = start;
  let timer = 0;
  let width = 0;
  const go = (i, quick) => {
    const s = row.children[i];
    row.scrollTo({ left: s.offsetLeft - (row.clientWidth - s.clientWidth) / 2, behavior: calm || quick ? 'instant' : 'smooth' });
  };
  const mark = () => {
    if (!loop) { prev.disabled = now === 0; next.disabled = now === n - 1; }
    dots.forEach((d, i) => d.toggleAttribute('aria-current', i === now));
    slides.forEach((s, i) => s.classList.toggle('on', i === now));
  };
  const paint = () => {
    if (row.clientWidth !== width) return;   // กำลังหมุนจอ รอจัดตำแหน่งใหม่ก่อน
    const mid = row.scrollLeft + width / 2;
    const far = (s) => Math.abs(s.offsetLeft + s.clientWidth / 2 - mid);
    now = slides.reduce((best, s, i) => (far(s) < far(slides[best]) ? i : best), 0);
    mark();
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  row.addEventListener('scroll', paint, { passive: true });
  for (const ev of ['pointerdown', 'keydown', 'wheel']) row.addEventListener(ev, stop, { passive: true });
  // Touch uses native momentum and CSS snapping. Mouse and pen use pointer capture.
  if (root.classList.contains('shows')) {
    let drag = null;
    let blockClick = false;
    row.addEventListener('dragstart', e => e.preventDefault());
    row.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      blockClick = false;
      if (e.pointerType === 'touch') return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: row.scrollLeft, index: now, active: false };
    });
    row.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!(e.buttons & 1)) { finish(e); return; }
      const dx = e.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(dx) < Math.abs(e.clientY - drag.y)) { drag = null; return; }
        row.setPointerCapture(e.pointerId);
        row.classList.add('dragging');
        drag.active = true;
        blockClick = true;
      }
      row.scrollLeft = drag.left - dx;
    });
    function finish(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      drag = null;
      if (!d.active) return;
      const distance = row.scrollLeft - d.left;
      paint();
      let target = now;
      if (target === d.index && Math.abs(distance) >= Math.min(60, slides[0].clientWidth * .16)) {
        target += Math.sign(distance);
      }
      row.classList.remove('dragging');
      go(Math.max(0, Math.min(n - 1, target)));
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) row.addEventListener(type, finish);
    row.addEventListener('pointerleave', () => { if (!drag?.active) drag = null; });
    row.addEventListener('click', e => {
      if (blockClick && e.detail !== 0) { e.preventDefault(); e.stopImmediatePropagation(); }
      blockClick = false;
    }, true);
    row.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const i = Math.max(0, Math.min(n - 1, now + (e.key === 'ArrowRight' ? 1 : -1)));
      if (e.target !== row) slides[i].querySelector('.hero')?.focus({preventScroll:true});
      go(i);
    });
    row.setAttribute('aria-label', L('เลือกบทเรียน ปัดซ้ายขวา ลากด้วยเมาส์ หรือใช้ปุ่มลูกศร','Swipe, drag or use arrow keys to select a lesson'));
  }
  root.append(row, n > 1 ? h('div', { class: 'nav' }, prev, h('div', { class: 'dots' }, dots), next) : '');
  mark();
  // ขึ้นจอครั้งแรกหรือหมุนจอ ให้ป้ายเดิมอยู่กลาง
  new ResizeObserver(() => { if (row.clientWidth !== width) { go(now, true); width = row.clientWidth; } }).observe(row);
  if (auto && n > 1 && !calm && !document.activeElement?.matches('input')) {
    document.addEventListener('focusin', (e) => { if (e.target.matches('input, .banners *')) stop(); });
    timer = setInterval(() => { if (!root.isConnected) stop(); else if (!document.hidden) go((now + 1) % n); }, STAY);
  }
  return root;
}

// คืนกล่องเปล่าก่อน แล้วเติมป้ายเมื่อโหลดเสร็จ ถ้าโหลดไม่ได้ หน้าเข้าสู่ระบบยังใช้ได้ปกติ
export function banners() {
  const root = h('section', { class: 'banners', 'aria-label': 'ป้ายแนะนำแอป' });
  loadBanners().then((list) => (list.length ? carousel(root, list.map((b, i) => slide(b, i, list.length)), { auto: true }) : root.remove()))
    .catch((err) => { console.warn('เปิดป้ายแนะนำไม่ได้', err); root.remove(); });
  return root;
}
