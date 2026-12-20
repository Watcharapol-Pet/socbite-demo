// เข้าแอปครั้งแรก: สไลด์แนะนำ 3 หน้า แล้วลูกศรชี้ปุ่มบนหน้าแรกจริง แตะที่ใดก็ได้เพื่อปิด
// คลิปแนะนำจากครูจะขึ้นก่อน ถ้าใส่รหัสคลิปไว้ใน content/welcome.json · จำแยกรายคนในเครื่องนั้น ดูซ้ำได้จากหน้าฉัน
import { h, icon } from './ui.js';
import { L } from './lang.js';
import { read, savedEps, write } from './store.js';
import { account } from './account.js';
import { mine } from './me.js';
import { loadWelcome } from './content.js';

const seen = () => read('guide', true) ?? {};
const mark = (what) => write('guide', { ...seen(), ...what }, true);

// เคยเรียนหรือสอบแล้วจากเครื่องอื่น ไม่ใช่การเข้าครั้งแรก
function veteran() {
  if (!account()) return false;
  const exam = read('exam', true);
  return !!(exam?.pre?.done || exam?.post?.done || savedEps().length || Object.keys(mine().days).length);
}

export async function welcome(again = false) {
  const clip = await loadWelcome();
  if (clip.youtube_id && (again || seen().clip !== clip.youtube_id)) await film(clip);
  if (!clip.tour || (!again && seen().tour)) return;
  mark({ tour: true });   // จำตั้งแต่ตอนขึ้น ปิดแอปหรือรีเฟรชกลางทางก็ไม่ขึ้นซ้ำ
  if ((again || !veteran()) && await slides()) await pointAll();
}

function film(clip) {
  return new Promise((done) => {
    const never = h('input', { type: 'checkbox' });
    const box = h('dialog', { class: 'welcome', 'aria-label': clip.title, onclose: () => { if (never.checked) mark({ clip: clip.youtube_id }); box.remove(); done(); } },
      h('header', {}, h('h2', {}, clip.title), h('button', { type: 'button', class: 'plain', onclick: () => box.close() }, L('ปิด', 'Close'))),
      h('iframe', { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(clip.youtube_id)}?playsinline=1&rel=0`, title: clip.title, allow: 'autoplay; encrypted-media; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin' }),
      h('label', {}, never, L('ไม่ต้องแสดงอีก', "Don't show again")),
      h('button', { type: 'button', class: 'btn', onclick: () => box.close() }, L('เข้าใจแล้ว', 'Got it')));
    document.body.append(box);
    box.showModal();
  });
}

/* ---------- สไลด์เต็มจอ ---------- */
const pic = (src, cls, style) => h('div', { class: cls, style }, h('img', { src: `assets/${src}`, alt: '', draggable: 'false' }));
const ART = [
  () => [h('i', { class: 'glow' }),
    pic('kruf.webp', 'kru'),
    pic('icons/piggy.svg', 'prop', 'left:4%;top:43%'), pic('icons/price-tag.svg', 'prop', 'left:9%;top:11%;animation-delay:-1s'),
    pic('icons/bank-central.svg', 'prop', 'right:9%;top:13%;animation-delay:-2s'), pic('icons/econ-chart.svg', 'prop', 'right:4%;top:47%;animation-delay:-3s')],
  () => [h('i', { class: 'glow' }), h('div', { class: 'phone' }, h('b', {}, L('เงินกำลังทำหน้าที่ใด?', 'What is money doing here?')),
    h('div', { class: 'qa' }, L('ออมเงินวันละ 10 บาท\nไว้ใช้ตอนปิดเทอม', 'Saving 10 baht a day for the holidays')),
    h('span', { class: 'no' }, h('img', { src: 'assets/icons/scan-pay.svg', alt: '' }), L('แลกเปลี่ยน', 'Exchange'), icon('cross', 20)),
    h('span', { class: 'yes' }, h('img', { src: 'assets/icons/piggy.svg', alt: '' }), L('เก็บรักษามูลค่า', 'Store of value'), icon('tick', 20)),
    h('span', {}, h('img', { src: 'assets/icons/price-tag.svg', alt: '' }), L('วัดมูลค่า', 'Measure of value'))),
    pic('feedback/1.webp', 'prop', 'right:6%;bottom:6%;width:30%;border:4px solid #0c0e0b;overflow:hidden;background:#242b20')],
  () => [h('i', { class: 'glow' }),
    ...[['ep05', -24], ['ep09', 24], ['ep01', 0]].map(([ep, deg]) => pic(`card-fronts/${ep}.webp`, 'fan', `rotate:${deg}deg`)),
    pic('medals/streak.svg', 'medal', 'left:15%;bottom:1%;width:23%'), pic('medals/perfect.svg', 'medal', 'right:13%;bottom:-1%;width:26%;animation-delay:-1.6s'),
    ...['left:4%;top:6%;width:8%', 'right:5%;top:2%;width:10%', 'left:0;top:62%;width:5%'].map((style) => { const s = h('i', { class: 'spark', style }); s.innerHTML = '<svg viewBox="0 0 20 20"><path d="M10 0Q11 9 20 10 11 11 10 20 9 11 0 10 9 9 10 0Z" fill="#fff"/></svg>'; return s; })],
];
const WORDS = () => [
  [L('สังคมทีละคำ กับครูเอฟ', 'Social studies, bite by bite'), L('ดูคลิปสั้น ๆ แล้วหยุดตอบคำถาม\nได้คิดตามทันที จำได้ดีกว่าดูผ่าน ๆ', 'Short clips that pause to ask. Thinking as you watch helps it stick')],
  [L('ผิดได้ ไม่เป็นไร', 'Mistakes are fine'), L('อ่านให้จบก่อนตอบ\nตรงที่ผิดคือจุดที่จะเก่งขึ้น', 'Read before you answer. Every mistake shows where to grow')],
  [L('ทวนบ่อย จำได้นาน', 'Review to remember'), L('เก็บการ์ดไว้พลิกอ่าน\nกลับมาวันละนิด ดีกว่าอ่านรวดเดียว', 'Flip your cards a little every day. It beats cramming')],
];

function slides() {
  return new Promise((done) => {
    const pages = WORDS().map(([title, text], n) => h('section', { 'aria-label': `${n + 1}/${ART.length}` }, h('div', { class: 'stage-art', 'aria-hidden': 'true' }, h('div', { class: 'set' }, ART[n]())), h('h2', {}, title), h('p', {}, text)));
    const reel = h('div', { class: 'reel' }, pages);
    const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, pages.map(() => h('i', {})));
    const now = () => Math.round(reel.scrollLeft / reel.clientWidth);
    const next = h('button', { type: 'button', class: 'btn', onclick: () => { if (now() >= pages.length - 1) box.close('all'); else reel.scrollTo({ left: (now() + 1) * reel.clientWidth, behavior: 'smooth' }); } });
    const paint = () => {
      const i = now();
      [...dots.children].forEach((d, n) => d.classList.toggle('on', n === i));
      next.textContent = i === pages.length - 1 ? L('เริ่ม', 'Start') : L('ต่อไป', 'Next');
    };
    reel.addEventListener('scroll', paint, { passive: true });
    const box = h('dialog', { class: 'intro', tabindex: '-1', 'aria-label': L('แนะนำแอป', 'Welcome'), onclose: () => { box.remove(); done(box.returnValue === 'all'); } },
      h('button', { type: 'button', class: 'plain skip', onclick: () => box.close() }, L('ข้าม', 'Skip')), reel, dots, next);
    document.body.append(box);
    box.showModal();
    box.focus();
    paint();
  });
}

/* ---------- ลูกศรชี้ปุ่มบนหน้าจริง ---------- */
// หน้าแรกเลื่อนคลิปได้ เอาปุ่มของคลิปที่เห็นอยู่
function spot(sel) {
  for (const e of document.querySelectorAll(sel)) {
    const r = e.getBoundingClientRect();
    if (r.width && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 4) return r;
  }
  return null;
}
const tab = (id) => `#nav a[href$="#${id}"]`;

async function pointAll() {
  scrollTo(0, 0);
  await point([
    ['.exam4', L('แบบทดสอบ', 'Tests'), L('ก่อนเรียนตอบเท่าที่รู้\nเรียนจบมาดูว่าเก่งขึ้นแค่ไหน', 'Answer what you know, then see how far you get'), 'under'],
    ['.shows .go', L('เริ่มเรียน', 'Start'), L('จบคลิปนี้ คลิปถัดไปจึงเปิด', 'Finish one to unlock the next'), 'left'],
    ['.daily', L('ภารกิจวันนี้', 'Daily missions'), L('ทำวันละนิด ไฟไม่ดับ', 'Keep your streak alive'), 'over'],
  ], '');
  await point([
    ['#bell', L('แจ้งเตือน', 'Alerts'), L('ประกาศจากครู และเหรียญใหม่', 'News and new medals'), 'bell'],
    [tab('me'), L('หน้าฉัน', 'My page'), L('ดู XP เหรียญ ใส่รูปและชื่อเล่น', 'XP, medals, photo, nickname'), 'high'],
    [tab('cards'), L('สมุดการ์ด', 'Cards'), L('พลิกอ่านทบทวนได้ตลอด', 'Flip to review anytime'), 'lowL'],
    [tab('rank'), L('อันดับ', 'Ranks'), L('เราและห้องเรา', 'You and your class'), 'lowR'],
  ], 'mid');
}

function point(list, close) {
  return new Promise((done) => {
    const box = h('dialog', { class: 'point', tabindex: '-1', 'aria-label': L('ปุ่มต่าง ๆ ในหน้าแรก', 'Home screen buttons'), onclick: () => box.close(), onclose: () => { cancelAnimationFrame(watch); box.remove(); done(); } });
    // ล็อกตำแหน่ง: ปุ่มขยับเมื่อไร (ย่อขยายหน้าต่าง หมุนจอ ภาพโหลดเสร็จ) วาดใหม่ให้ตรงปุ่มทันที
    let watch = 0;
    let last = '';
    const places = () => `${innerWidth} ${innerHeight} ${list.map(([sel]) => { const r = spot(sel); return r ? [r.left, r.top, r.width, r.height].map(Math.round) : '-'; }).join(' ')}`;
    const follow = () => { const at = places(); if (at !== last) { last = at; draw(); } if (box.open) watch = requestAnimationFrame(follow); };
    function draw() {
      const W = innerWidth;
      const H = innerHeight;
      const holes = [];
      const arrows = [];
      const notes = [];
      // ลูกศรเส้นโค้งเหมือนวาดมือ จากข้อความไปหาปุ่ม
      const arrow = (x1, y1, x2, y2, bend) => {
        const cx = (x1 + x2) / 2 + (y2 - y1) * bend;
        const cy = (y1 + y2) / 2 - (x2 - x1) * bend;
        const a = Math.atan2(y2 - cy, x2 - cx);
        const tip = (t) => `${x2 - 15 * Math.cos(a + t)} ${y2 - 15 * Math.sin(a + t)}`;
        arrows.push(`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}M${tip(0.6)}L${x2} ${y2}L${tip(-0.6)}`);
      };
      const put = (title, text, style, right) => { const n = h('div', { class: `hint${right ? ' r' : ''}`, style }, h('h3', {}, title), h('p', {}, text)); notes.push(n); };
      let from = 0;
      let gap = H * 0.4;   // ป้ายปิดอยู่กลางช่องว่างระหว่างข้อความบนกับล่าง
      for (const [sel, title, text, way] of list) {
        const r = spot(sel);
        if (!r) continue;
        const mx = (r.left + r.right) / 2;
        const my = (r.top + r.bottom) / 2;
        if (way === 'over' && r.top - from < 112) continue;   // จอเตี้ย ไม่มีที่ให้ข้อความ
        const round = ['.exam4', '.daily'].includes(sel) ? 20 : Math.min(r.width, r.height) / 2 + 5;
        const pad = 5;
        const side = round === 20 ? r : { left: mx - 29, top: my - 29, width: 58, height: 58 };
        const hole = round === 20 ? { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, r: 20 } : { x: side.left, y: side.top, w: 58, h: 58, r: 29 };
        holes.push(hole);
        if (way === 'under') { put(title, text, `left:${r.left + 102}px;top:${r.bottom + 34}px`); arrow(r.left + 90, r.bottom + 56, r.left + 43, r.bottom + 13, -0.32); }
        if (way === 'left') { put(title, text, `right:${W - hole.x + 66}px;top:${my - 18}px`, true); arrow(hole.x - 56, my - 3, hole.x - 9, my, -0.12); }
        if (way === 'over') { put(title, text, `left:${r.left + 102}px;top:${r.top - 92}px`); arrow(r.left + 90, r.top - 70, r.left + 46, r.top - 12, 0.32); }
        if (way === 'bell') { put(title, text, `right:${W - mx + 34}px;top:${r.bottom + 46}px`, true); arrow(mx - 26, r.bottom + 64, mx, r.bottom + 16, 0.3); }
        if (way === 'high') { gap = (from + 101 + r.top - 260) / 2 - 21; put(title, text, `right:${W - mx + 34}px;top:${r.top - 260}px`, true); arrow(mx - 24, r.top - 240, mx, hole.y - 9, -0.14); }
        if (way === 'lowL') { put(title, text, `left:${mx - Math.min(98, mx - 12)}px;top:${r.top - 142}px;max-width:${Math.min(W * 0.42, 164)}px`); arrow(mx - 26, r.top - 52, mx, hole.y - 9, 0.25); }
        if (way === 'lowR') { put(title, text, `left:${mx - 76}px;top:${r.top - 142}px;max-width:${Math.min(W * 0.34, 133)}px`); arrow(mx - 22, r.top - 66, mx, hole.y - 9, 0.22); }
        from = r.bottom;
      }
      if (!holes.length) return box.open ? box.close() : done();
      const veil = h('div', {});
      veil.innerHTML = `<svg class="veil" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><mask id="holes"><rect width="${W}" height="${H}" fill="#fff"/>${holes.map((o) => `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r}" fill="#000"/>`).join('')}</mask></defs><rect width="${W}" height="${H}" fill="#050706" opacity=".92" mask="url(#holes)"/>${holes.map((o) => `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r}" fill="none" stroke="#b6ff00" stroke-width="2.5"/>`).join('')}<path d="${arrows.join('')}" fill="none" stroke="#b6ff00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      box.replaceChildren(veil.firstChild, ...notes, h('button', { type: 'button', class: 'close', style: close ? `top:${gap}px` : 'bottom:16px' }, close ? L('แตะที่ใดก็ได้ เพื่อเริ่มใช้งาน', 'Tap anywhere to start') : L('แตะที่ใดก็ได้ เพื่อไปต่อ', 'Tap anywhere to continue')));
      return null;
    }
    document.body.append(box);
    last = places();
    draw();
    if (box.childNodes.length) { box.showModal(); box.focus(); follow(); } else box.remove();
  });
}
