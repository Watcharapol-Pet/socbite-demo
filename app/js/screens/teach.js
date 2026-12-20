// แดชบอร์ดครู (?teacher): ภาพรวม · นักเรียน · ผลสอบ · ตั้งค่า · ข้อมูลอยู่ในหน่วยความจำเท่านั้น ไม่เก็บลงเครื่อง
import { stamp } from '../config.js';
import { L } from '../lang.js';
import { soundButton } from '../sound-button.js';
import { h, icon, biting, waiting } from '../ui.js';
import { call } from '../account.js';
import { loadCatalog } from '../content.js';
import { face } from '../who.js';
import { streaks } from '../me.js';
import { level, shelfOf } from '../medals.js';
import { surveyOf } from '../progress.js';
import { reasons, selfStudy } from '../habit.js';
import { frequency, times } from './board.js';
import { medal } from './me.js';
import { area, ring, shade, shift, spread } from '../charts.js';

const KEY = 'socdemo.teacher';
export const token = () => { try { localStorage.removeItem(KEY); return sessionStorage.getItem(KEY); } catch { return null; } };   // ลบบัตรที่รุ่นก่อนเคยจำไว้ในเครื่อง
// ไม่จำครูไว้ในเครื่อง หายเมื่อปิดแท็บ · เก็บบัตรผ่าน ไม่เก็บ PIN
export const keepTeacher = (t) => { try { localStorage.removeItem(KEY); if (t) sessionStorage.setItem(KEY, t); else sessionStorage.removeItem(KEY); } catch { /* ต้องเข้าใหม่เมื่อรีเฟรช */ } };

const TABS = [['view', 'ภาพรวม', 'home'], ['people', 'นักเรียน', 'me'], ['tests', 'ผลสอบ', 'trend'], ['set', 'ตั้งค่า', 'tune']];
const WEEK = 7 * 864e5;
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const sd = (x) => { const m = mean(x); return x.length > 1 ? Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1)) : 0; };
const f1 = (n) => n.toFixed(1);
const f2 = (n) => n.toFixed(2);
const ended = (s) => Object.values(s.clips).filter((v) => v === 9).length;
const full = (s) => `${s.name} ${s.last}`.trim();
const ago = (t) => {
  if (!t) return 'ยังไม่เริ่มเรียน';
  const day = (x) => new Date(x).setHours(0, 0, 0, 0);
  const d = Math.round((day(Date.now()) - day(t)) / 864e5);
  return d <= 0 ? 'วันนี้' : d === 1 ? 'เมื่อวาน' : `${d} วันก่อน`;
};

export async function openTeach({ view, first, sample, out }) {
  const { clips, units } = await loadCatalog();
  let data = first;
  let room = '';
  let filter = 'all';
  let find = '';
  let deep = 'pre';
  let term = '';            // ว่าง = ภาคเรียนปัจจุบัน · เช่น 2569/2 = ดูรุ่นเก่า
  let pickItem = 0;
  let pics = new Map();     // รูปนักเรียน ทยอยโหลดรอไว้ตั้งแต่เปิดหน้าครู อยู่ในหน่วยความจำเท่านั้น
  let deepOne = new Map();  // ข้อมูลหน้าฉันของคนที่เปิดดูแล้ว
  const done = (s) => ended(s) >= clips.length;
  const idle = (s) => !term && s.on && !done(s) && s.seen < Date.now() - WEEK;
  const why = (s) => (term ? [] : reasons(s, idle(s)));   // รุ่นเก่าจบไปแล้ว ไม่มีอะไรต้องตาม
  const FILTERS = {
    all: ['ทั้งหมด', () => true],
    done: ['เรียนครบทุกคลิป', done],
    going: ['กำลังเรียน', (s) => s.on && !done(s)],
    off: ['ยังไม่เคยเข้าแอป', (s) => !s.on],
    pre: ['ยังไม่สอบก่อนเรียน', (s) => !s.pre],
    idle: ['ไม่ได้เรียนเกิน 7 วัน', idle],
    watch: ['ควรคุยด้วย', (s) => why(s).length > 0],
    post: ['เรียนครบ ยังไม่สอบหลังเรียน', (s) => done(s) && !s.post],
  };

  const nav = document.getElementById('nav');
  const links = TABS.map(([id, name, pic]) => h('a', { href: `#${id}`, 'aria-label': name }, icon(pic, 26), h('span', {}, name)));
  nav.hidden = false;
  nav.replaceChildren(...links);
  document.body.dataset.step = 'hub';
  document.body.dataset.hub = 'teach';

  const leave = () => { keepTeacher(null); out(); };
  const ask = async (body, wait = 45000) => {
    if (sample) return sample.answer(body, data);
    const r = await call({ ...body, ...(term && { term }), token: token() }, { wait });
    if (r.error === 'login_again') leave();
    return r;
  };
  const here = () => data.students.filter((s) => !room || s.room === room);
  const rooms = () => [...new Set(data.students.map((s) => s.room))].sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));

  function head(title) {
    const when = h('p', { role: 'status' }, sample ? 'ข้อมูลตัวอย่าง ไม่ใช่นักเรียนจริง' : `ข้อมูลเมื่อ ${new Date(data.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.`);
    const again = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'โหลดข้อมูลใหม่', onclick: async () => {
      again.disabled = true;
      when.textContent = 'กำลังโหลดใหม่…';
      const r = await ask({ action: 'tdata' });
      if (r.ok) { data = r.data; pics = new Map(); deepOne = new Map(); paint(); return warm(); }
      again.disabled = false;
      when.textContent = 'โหลดใหม่ไม่สำเร็จ ลองกดอีกครั้ง';
      return null;
    } }, icon('back', 21));
    return h('header', { class: 'tc-head' }, h('div', {}, h('h1', {}, title), when), h('div', { class: 'tc-tools' }, soundButton(), again));
  }
  // มีมากกว่าหนึ่งภาคเรียนเมื่อไร จึงขึ้นช่องเลือกรุ่น
  // บอกแค่ปี ยกเว้นปีเดียวกันมีสองภาค จึงบอกภาคด้วย ไม่ให้ชื่อซ้ำ
  const named = (k) => {
    const [y, n] = k.split('/');
    const twin = [...(data.terms ?? []).map((t) => t.key), current].some((x) => x !== k && x.split('/')[0] === y);
    return `ปีการศึกษา ${y}${twin ? ` ภาค ${n}` : ''}`;
  };
  let current = '';
  function era() {
    const all = data.terms ?? [];
    if (!term) current = `${data.config.year}/${data.config.term}`;
    if (all.length < 2) return null;
    const box = h('select', { 'aria-label': 'เลือกปีการศึกษา', onchange: async () => {
      const was = term;
      term = box.value === current ? '' : box.value;
      box.disabled = true;
      const r = await ask({ action: 'tdata' });
      if (r.ok) { data = r.data; room = ''; filter = 'all'; pics = new Map(); deepOne = new Map(); pickItem = 0; } else term = was;
      paint();
      if (r.ok) warm();
    } }, [...new Set([...all.map((t) => t.key), current])].sort().reverse().map((k) => h('option', { value: k, selected: k === (term || current) }, named(k) + (k === current ? ' (ปัจจุบัน)' : ''))));
    return h('div', { class: 'tc-era' }, box, term && h('p', {}, 'กำลังดูข้อมูลย้อนหลัง'));
  }
  function years() {
    const all = (data.terms ?? []).filter((t) => t.pre != null || t.post != null);
    if (all.length < 2) return null;
    return h('section', { class: 'card tc-box' }, h('h2', {}, 'เทียบแต่ละรุ่น'), h('p', { class: 'mut' }, 'คะแนนเฉลี่ยคิดเป็นร้อยละ'), legend(),
      h('ul', { class: 'tc-units' }, [...all].reverse().map((t) => h('li', {}, h('span', {}, named(t.key)), now(t.pre == null ? null : Math.round(t.pre), t.post == null ? null : Math.round(t.post)), shift(t.pre, t.post),
        h('small', {}, t.both ? `${t.gain < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${f1(Math.abs(t.gain))} จุด จาก ${t.both} คนที่สอบครบสองครั้ง` : 'ยังไม่มีคนสอบครบสองครั้ง')))),
      h('p', { class: 'mut' }, 'ถ้าเปลี่ยนข้อสอบระหว่างปี คะแนนสองรุ่นเทียบกันตรง ๆ ไม่ได้'));
  }
  function picker() {
    const all = rooms();
    if (all.length < 2) return null;
    return h('div', { class: 'tc-chips', role: 'group', 'aria-label': 'เลือกห้อง' }, ['', ...all].map((r) => h('button', { type: 'button', 'aria-pressed': String(r === room), onclick: () => { room = r; paint(); } }, r || 'ทุกห้อง')));
  }
  const empty = () => h('p', { class: 'card tc-empty' }, 'ยังไม่มีรายชื่อนักเรียน วางรายชื่อในแผ่นนักเรียนของชีตก่อน');

  // คนที่ควรคุยด้วย เรียงจากสัญญาณมากไปน้อย หายไปอย่างเดียวไว้ท้ายสุด
  const tags = (list) => h('span', { class: 'tc-tags' }, list.map((r) => h('i', { class: r.k }, r.name)));
  function talk(list) {
    if (term || !list.some((s) => s.habit)) return null;
    const who = list.map((s) => ({ s, r: why(s) })).filter((x) => x.r.some((r) => r.k !== 'idle')).sort((a, b) => b.r.length - a.r.length || b.s.seen - a.s.seen);
    return h('section', { class: 'card tc-box tc-talk' }, h('h2', {}, 'ควรคุยด้วย'), h('p', { class: 'mut' }, who.length ? 'ดูจาก 3 คลิปล่าสุด เป็นสัญญาณให้เริ่มคุย ไม่ใช่คำตัดสิน' : 'ตอนนี้ไม่มีใครมีสัญญาณน่าห่วงใน 3 คลิปล่าสุด'),
      who.length > 0 && h('ul', {}, who.slice(0, 5).map(({ s, r }) => h('li', {}, h('a', { href: `#s-${s.id}` }, mini(s), h('span', {}, h('b', {}, full(s)), h('small', {}, [!room && s.room, `เลขที่ ${s.no}`].filter(Boolean).join(' · '))), tags(r), icon('next', 16))))),
      who.length > 5 && h('a', { class: 'btn2', href: '#people', onclick: () => { filter = 'watch'; find = ''; } }, `ดูทั้งหมด ${list.filter((s) => why(s).length).length} คน`));
  }
  // ระบบดูแลตัวเองทุกคืน ครูเห็นเฉพาะเวลามีเรื่อง
  const CARE = { fit: 'ปรับแผ่นให้ตรงรุ่น', schedule: 'ตั้งเวลาทำงานกลางคืน', archive: 'ย้ายเหตุการณ์เก่าเข้าคลัง', backup: 'สำรองข้อมูล', folder: 'ย้ายไฟล์ใหม่เข้าโฟลเดอร์ของชีต', tidy: 'ล้างเลขชุดของภาคก่อน', size: 'วัดพื้นที่', index: 'เขียนแผ่นสารบัญ' };
  function trouble() {
    const c = data.care;
    if (!c) return [];
    return [!c.at && 'ระบบดูแลอัตโนมัติยังไม่เคยทำงาน', c.at > 0 && data.at - c.at > 2 * 864e5 && `ระบบดูแลอัตโนมัติไม่ทำงานมา ${Math.floor((data.at - c.at) / 864e5)} วัน`,
      c.err.length > 0 && `คืนก่อนทำไม่สำเร็จ: ${c.err.map((k) => CARE[k] ?? k).join(', ')}`, c.pct >= 80 && `ชีตใช้พื้นที่ไปแล้ว ${c.pct}%`, c.lost > 0 && `บันทึกเหตุการณ์ละเอียดไม่ได้ ${c.lost} รายการ คะแนนและความคืบหน้ายังอยู่ครบ`].filter(Boolean);
  }

  /* ---------- ภาพรวม ---------- */
  function overview() {
    const list = here();
    const n = list.length;
    if (!n) return [empty()];
    const jump = (k) => ({ href: '#people', onclick: () => { filter = k; find = ''; } });
    const count = (k) => list.filter(FILTERS[k][1]).length;
    const parts = [['done', 'เรียนครบ', 'p3'], ['going', 'กำลังเรียน', 'p2'], ['off', 'ยังไม่เคยเข้า', 'p1']].map(([k, name, cls]) => [k, name, cls, count(k)]);
    const week = list.filter((s) => s.seen >= Date.now() - WEEK).length;
    const avg = (k) => { const x = list.filter((s) => s[k]); return { n: x.length, m: x.length ? mean(x.map((s) => s[k].s)) : null, of: x[0]?.[k].of }; };
    const [was, now] = [avg('pre'), avg('post')];
    const both = list.filter((s) => s.pre && s.post);
    const up = both.length ? mean(both.map((s) => s.post.s - s.pre.s)) : null;
    const mark = (name, r, cls) => h('div', { class: cls }, h('h3', {}, name), h('p', {}, h('b', { class: 'num' }, r.n ? f1(r.m) : '–'), r.n > 0 && h('span', {}, `/${r.of}`)), h('small', {}, r.n ? `สอบแล้ว ${r.n} คน` : 'ยังไม่มีคนสอบ'));
    const look = [['pre', 'ยังไม่สอบก่อนเรียน', 'pencil'], ['idle', 'ไม่ได้เรียนเกิน 7 วัน', 'clock'], ['post', 'เรียนครบ ยังไม่สอบหลังเรียน', 'flag']].map((x) => [...x, count(x[0])]).filter((x) => x[3]);
    const per = (s, u) => { const own = clips.filter((c) => c.unit === u.id); return pct(s.reduce((a, x) => a + own.filter((c) => x.clips[c.ep] === 9).length, 0), s.length * own.length); };
    const at = clips.map((c) => list.filter((s) => s.clips[c.ep] === 9).length);
    // จุดที่คนหายไปมากที่สุด เป็นค่าที่เปิดไว้ให้ดูก่อน
    const drop = at.reduce((best, v, i) => (i && at[i - 1] - v > at[best - 1] - at[best] ? i : best), 1);
    const told = h('p', { class: 'tc-read', role: 'status' });
    const clip = (i) => told.replaceChildren(h('span', {}, h('b', {}, `คลิป ${clips[i].ep}`), ` ${clips[i].title}`), h('b', { class: 'num' }, `${at[i]} คน`));
    const bad = trouble();
    return [
      bad.length > 0 && h('a', { class: 'card tc-alert', href: '#set' }, icon('bell', 20), h('span', {}, h('b', {}, 'ระบบหลังบ้านต้องการให้ดู'), h('small', {}, bad[0])), icon('next', 16)),
      h('section', { class: 'card tc-hero' },
        h('div', { class: 'tc-ring', role: 'img', 'aria-label': `นักเรียน ${n} คน ${parts.map((p) => `${p[1]} ${p[3]} คน`).join(' ')}` }, ring(parts.map((p) => [p[3], p[2]]), n), h('p', {}, h('b', { class: 'num' }, n), h('small', {}, 'คน'))),
        h('ul', {}, parts.map(([k, name, cls, c]) => h('li', {}, h('a', jump(k), h('i', { class: cls }), h('span', {}, name), h('b', { class: 'num' }, c), icon('next', 16))))),
        h('p', { class: 'tc-foot' }, icon('trend', 17), h('span', {}, '7 วันนี้มาเรียน ', h('b', {}, `${week} คน`), ` · เฉลี่ยคนละ ${f1(mean(list.map(ended)))} คลิป`))),
      h('section', { class: 'card tc-jump' }, mark('ก่อนเรียน', was, 'was'),
        h('div', { class: 'by' }, icon('next', 20), up != null && h('b', { class: 'num' }, `${up < 0 ? '−' : '+'}${f1(Math.abs(up))}`)), mark('หลังเรียน', now, 'now'),
        up != null && h('small', { class: 'of' }, `ตัวเลขตรงกลางคิดจาก ${both.length} คนที่สอบครบสองครั้ง`)),
      look.length > 0 && h('section', {}, h('h2', { class: 'tc-h' }, 'ควรติดตาม'), h('div', { class: 'tc-look' }, look.map(([k, name, pic, c]) => h('a', { class: 'card', ...jump(k) }, icon(pic, 20), h('b', { class: 'num' }, c), h('span', {}, name))))),
      talk(list),
      h('section', { class: 'card tc-box' }, h('h2', {}, 'เรียนไปถึงคลิปไหนกันแล้ว'), told,
        h('div', { class: 'tc-axis' }, h('div', { class: 'y', 'aria-hidden': 'true' }, [n, Math.round(n / 2), 0].map((v) => h('span', {}, v))), area(at, n, drop, (i) => `คลิป ${clips[i].ep} ${clips[i].title} เรียนจบ ${at[i]} คน`, clip)),
        h('div', { class: 'tc-units-x', 'aria-hidden': 'true' }, units.map((u) => h('span', { style: `flex:${clips.filter((c) => c.unit === u.id).length}` }, `หน่วย ${u.id}`)))),
      !room && rooms().length > 1 && h('section', { class: 'card tc-box' }, h('h2', {}, 'แต่ละห้องเรียนไปแล้วกี่เปอร์เซ็นต์'),
        h('div', { class: 'tc-heat', style: `--n:${units.length}` }, h('span', {}), units.map((u) => h('small', { title: u.name }, `หน่วย ${u.id}`)),
          rooms().map((r) => { const own = data.students.filter((s) => s.room === r); const v = units.map((u) => per(own, u)); return h('button', { type: 'button', 'aria-label': `${r} ${units.map((u, i) => `หน่วย ${u.id} ${v[i]}%`).join(' ')}`, onclick: () => { room = r; paint(); scrollTo(0, 0); } }, h('b', {}, r), v.map((p) => h('i', { class: `num ${shade(p)}` }, p))); })),
        scale()),
    ];
  }
  const scale = () => h('p', { class: 'tc-scale', 'aria-hidden': 'true' }, 'น้อย', [0, 1, 2, 3, 4].map((k) => h('i', { class: `h${k}` })), 'มาก');

  /* ---------- นักเรียน ---------- */
  // ขอรูปเป็นชุด คนที่อยู่บนจอได้ก่อน ที่เหลือโหลดรอไว้เบื้องหลัง
  let queue = new Set();
  let pulling = 0;
  const mini = (s) => h('div', { class: 'mini', 'data-id': s.id, 'aria-hidden': 'true' }, ring([[ended(s), 'p3']], clips.length, 60, 4), avatar(s));
  const watchPics = (box) => box.querySelectorAll('.mini').forEach((x) => { if (!pics.has(x.dataset.id)) eye.observe(x); });
  const avatar = (s) => face({ nick: s.nick, photo: pics.get(s.id) }, s.name);
  const eye = new IntersectionObserver((seen) => { const now = seen.filter((x) => x.isIntersecting); now.forEach((x) => eye.unobserve(x.target)); queue = new Set([...now.map((x) => x.target.dataset.id), ...queue]); pull(); }, { rootMargin: '300px' });
  // ชีตตอบครั้งละ 2 วินาทีขึ้นไป จึงขอรูปก่อนที่ครูจะกดไปหน้านักเรียน คนที่ยังไม่เคยทำโปรไฟล์ไม่มีรูป ไม่ต้องถาม
  function warm() {
    for (const s of data.students) if (s.nick === undefined) pics.set(s.id, ''); else queue.add(s.id);
    pull();
  }
  // ขอพร้อมกันได้ 3 ชุด ครบทั้งระดับชั้นได้เร็วแม้ทุกคนใส่รูป · มีช่องใน pics แล้วแต่ยังว่าง = กำลังขออยู่
  function pull() {
    while (pulling < 3) {
      const ids = [...queue].filter((id) => !pics.has(id)).slice(0, 24);
      queue = new Set([...queue].filter((id) => !pics.has(id) && !ids.includes(id)));
      if (!ids.length) return;
      grab(ids);
    }
  }
  async function grab(ids) {
    const keep = pics;
    ids.forEach((id) => keep.set(id, undefined));
    pulling += 1;
    const r = await ask({ action: 'tpics', ids });
    pulling -= 1;
    if (!r.ok) return ids.forEach((id) => keep.delete(id));   // วาดหน้าใหม่แล้วจะขออีกครั้ง
    ids.forEach((id) => {
      keep.set(id, r.pics[id] ?? '');
      if (keep === pics && r.pics[id]) view.querySelectorAll(`.mini[data-id="${id}"] .avatar`).forEach((x) => x.replaceWith(avatar(data.students.find((s) => s.id === id))));
    });
    return pull();
  }
  // หน้าของคนที่อยู่บนจอ โหลดรูปปกและเวลาเรียนรอไว้ แตะแล้วขึ้นครบเลย
  const near = new Set();
  let peeking = 0;
  let later = 0;
  const look = new IntersectionObserver((seen) => {
    seen.forEach((x) => { const id = x.target.hash.slice(3); if (x.isIntersecting) near.add(id); else near.delete(id); });
    clearTimeout(later);
    later = setTimeout(peek, 350);   // เลื่อนผ่านเร็ว ๆ ไม่ต้องโหลด
  });
  function peek() {
    while (peeking < 3) {
      const s = data.students.find((x) => near.has(x.id) && x.on && !deepOne.has(x.id) && !jobs.has(x.id));
      if (!s) return;
      peeking += 1;
      getOne(s).then((r) => { peeking -= 1; if (r.ok) peek(); });
    }
  }
  function people() {
    if (!here().length) return [empty()];
    const box = h('ul', { class: 'tc-people' });
    const count = h('p', { class: 'mut', role: 'status' });
    const fill = () => {
      const q = find.trim().toLowerCase();
      const list = here().filter(FILTERS[filter][1]).filter((s) => !q || `${full(s)} ${s.nick || ''} ${s.id}`.toLowerCase().includes(q))
        .sort((a, b) => a.room.localeCompare(b.room, 'th', { numeric: true }) || String(a.sec).localeCompare(String(b.sec)) || Number(a.no) - Number(b.no) || a.ord - b.ord);
      count.textContent = `${list.length} คน`;
      box.replaceChildren(...list.map((s) => h('li', {}, h('a', { class: 'card', href: `#s-${s.id}` },
        mini(s),
        h('div', { class: 'who-is' }, h('b', {}, full(s), s.nick && h('small', {}, ` (${s.nick})`)), h('small', {}, [!room && s.room, s.sec && `ตอน ${s.sec}`, `เลขที่ ${s.no}`].filter(Boolean).join(' · ')), h('small', {}, s.on ? [h('b', { class: 'num' }, `${ended(s)}/${clips.length}`), ` คลิป · ${ago(s.seen)}`] : 'ยังไม่เคยเข้าแอป'), filter === 'watch' && tags(why(s))),
        h('div', { class: 'two' }, ['pre', 'post'].map((k) => h('span', {}, h('small', {}, k === 'pre' ? 'ก่อน' : 'หลัง'), h('b', { class: 'num' }, s[k] ? s[k].s : '–'))))))));
      eye.disconnect();
      watchPics(box);
      look.disconnect();
      near.clear();
      box.querySelectorAll('a.card').forEach((a) => look.observe(a));
    };
    const input = h('input', { type: 'search', placeholder: 'ค้นหาชื่อหรือเลขประจำตัว', 'aria-label': 'ค้นหานักเรียน', value: find, oninput: (e) => { find = e.target.value; fill(); } });
    const pick = h('select', { 'aria-label': 'กรองนักเรียน', onchange: (e) => { filter = e.target.value; fill(); } }, Object.entries(FILTERS).map(([k, [name]]) => h('option', { value: k, selected: k === filter }, name)));
    fill();
    return [h('div', { class: 'tc-find' }, input, pick), count, box];
  }

  function person(s) {
    const test = (k, name) => {
      const r = s[k];
      return h('div', { class: 'tc-mark' }, h('h3', {}, name), r ? [h('p', {}, h('b', { class: 'num' }, r.s), h('span', {}, `/${r.of}`)), h('small', {}, `ใช้ ${Math.max(1, Math.round(r.t / 60))} นาที`), h('small', {}, `ออกจากจอ ${r.away} ครั้ง`)] : h('p', { class: 'mut' }, 'ยังไม่สอบ'));
    };
    const got = deepOne.get(s.id);
    const my = { days: {}, gain: {}, spent: {}, medals: {}, ...got?.me };
    const me = surveyOf(clips, got?.progress ?? {});
    const lv = level(s.xp);
    const stat = (n, label, cls) => h('div', { class: 'card' }, h('b', { class: `num ${cls ?? ''}` }, n), h('p', {}, label));
    const fact = (label, value) => h('div', {}, h('dt', {}, label), h('dd', { class: 'num' }, value));
    const reach = (mark, label, value, href) => h('li', { class: value ? null : 'none' }, icon(mark, 18), value ? h(href ? 'a' : 'span', { href, 'aria-label': `${label} ${value}` }, value) : `ยังไม่ใส่${label}`);
    const nick = got?.me?.nick ?? s.nick;
    const photo = got?.me?.photo || pics.get(s.id);
    const medals = got && shelfOf(me, my, s.post);
    if (!got) fetchOne(s);
    const flags = why(s);
    return [
      h('a', { class: 'tc-back', href: '#people' }, icon('next', 18), 'รายชื่อนักเรียน'),
      h('section', { class: 'card profile' },
        h('div', { class: 'top-pic' }, h('div', { class: 'banner', 'aria-hidden': 'true' }, my.cover ? h('img', { src: my.cover, alt: '', decoding: 'sync' }) : h('div', { class: 'plain-cover' }))),
        h('div', { class: 'about' }, h('span', { class: 'round' }, face({ nick, photo }, s.name, 'big')),
          h('div', { class: 'words' }, h('h1', {}, nick || full(s)), nick && h('p', { class: 'mut' }, full(s)), my.bio && h('p', { class: 'bio' }, `“${my.bio}”`),
            h('dl', {}, fact('ชั้น', s.room), s.sec && fact('ตอน', s.sec), fact('เลขที่', s.no), fact('เลขประจำตัว', s.id)),
            h('ul', { class: 'reach' }, reach('phone', 'เบอร์โทร', s.phone, `tel:${s.phone}`), reach('chat', 'ไอดีไลน์', s.line))))),
      h('section', { class: 'nums' }, stat(s.xp.toLocaleString('en-US'), 'XP'), stat(`Lv.${lv.now}`, s.on ? `เรียนล่าสุด ${ago(s.seen)}` : 'ยังไม่เคยเข้าแอป'), stat(got ? `${streaks(my.days).now} วัน` : '…', 'ไฟต่อเนื่อง', 'streak-value')),
      flags.length > 0 && h('section', { class: 'card tc-box tc-why' }, h('h2', {}, 'ควรคุยเรื่องนี้'), h('ul', {}, flags.map((r) => h('li', {}, h('b', {}, r.name), h('small', {}, r.why))))),
      h('section', { class: 'card tc-box' }, h('h2', {}, 'แบบทดสอบ'), h('div', { class: 'tc-marks' }, test('pre', 'ก่อนเรียน'), test('post', 'หลังเรียน')), ...(s.pre || s.post ? [legend(), unitBars([s])] : [])),
      h('section', { class: 'card tc-box' }, h('h2', {}, `เรียนจบ ${ended(s)} จาก ${clips.length} คลิป`),
        h('ol', { class: 'tc-clips' }, clips.map((c) => { const v = s.clips[c.ep]; return h('li', { class: v === 9 ? 'ok' : v ? 'mid' : null, 'aria-label': `คลิป ${c.ep} ${v === 9 ? 'เรียนจบ' : v ? 'กำลังเรียน' : 'ยังไม่เริ่ม'}` }, c.ep); })),
        h('p', { class: 'tc-key' }, h('i', { class: 'ok' }), 'เรียนจบ ', h('i', { class: 'mid' }), 'กำลังเรียน ', h('i'), 'ยังไม่เริ่ม')),
      got?.habit && study(got.habit),
      ...(got ? [h('div', { class: 'my-dashboard' }, times(me, my.spent)), frequency(my.days, my.spent),
        h('section', { class: 'medals' }, h('header', {}, h('h2', {}, 'ชั้นเหรียญ'), h('span', { class: 'num' }, `${medals.filter((m) => m.got).length}/${medals.length}`)), h('ul', { class: 'card' }, medals.map(medal)))]
        : [h('p', { class: 'card tc-empty', id: 'more', role: 'status' }, biting(52), h('span', {}, 'กำลังโหลดเวลาเรียน ปฏิทิน และเหรียญ…'))]),
    ];
  }
  // หลักฐานการกำกับตนเอง: มาสม่ำเสมอ · ผิดแล้วย้อนดู · ประเมินตัวเองตรง
  function study(habit) {
    const x = selfStudy(habit);
    const line = (name, value, p, note) => h('li', {}, h('h3', {}, name), h('b', { class: 'num' }, value), p != null && h('i', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${p}%` })), h('small', {}, note));
    return h('section', { class: 'card tc-box tc-self' }, h('h2', {}, 'การกำกับตนเอง'), h('ul', {},
      line('มาเรียนสม่ำเสมอ', `${x.weeks}/${x.span} สัปดาห์`, pct(x.weeks, x.span), `มาเรียน ${x.days} วัน นับตั้งแต่วันแรกถึงวันล่าสุด`),
      x.wrong ? line('ผิดแล้วย้อนดูคลิป', `${pct(x.back, x.wrong)}%`, pct(x.back, x.wrong), `ย้อนดู ${x.back} จาก ${x.wrong} ครั้งที่ตอบผิดระหว่างดูคลิป`) : line('ผิดแล้วย้อนดูคลิป', '–', null, 'ยังไม่เคยตอบผิดระหว่างดูคลิป'),
      x.told > 0 && line('ปรับตัวหลังแอปเตือน', `${x.better}/${x.told} ครั้ง`, pct(x.better, x.told), 'แอปเตือนเมื่อตอบเร็วและผิดหลายครั้ง แล้วนับว่าดีขึ้นเมื่อตอบแบบไม่รีบ 5 ครั้งติดกัน'),
      x.judged ? line('ประเมินตัวเองตรง', `${x.fit}/${x.judged} คลิป`, pct(x.fit, x.judged), [x.over > 0 && `มั่นใจเกินผลจริง ${x.over} คลิป`, x.under > 0 && `ทำได้ดีกว่าที่คิด ${x.under} คลิป`].filter(Boolean).join(' · ') || 'ความมั่นใจใกล้เคียงผลควิซทุกคลิป') : line('ประเมินตัวเองตรง', '–', null, 'ยังไม่มีคลิปที่ประเมินความมั่นใจ')));
  }
  const jobs = new Map();   // คนที่กำลังขอข้อมูลอยู่ ไม่ขอซ้ำ
  function getOne(s) {
    if (!jobs.has(s.id)) {
      const keep = deepOne;
      jobs.set(s.id, ask({ action: 'tone', id: s.id }).then((r) => { jobs.delete(s.id); if (r.ok) keep.set(s.id, r); return r; }));
    }
    return jobs.get(s.id);
  }
  async function fetchOne(s) {
    const r = await getOne(s);
    if (location.hash !== `#s-${s.id}`) return;
    if (r.ok) { const y = scrollY; paint(); scrollTo(0, y); return; }
    document.getElementById('more')?.replaceChildren('โหลดข้อมูลหน้าฉันไม่สำเร็จ ', h('button', { type: 'button', class: 'btn2', onclick: () => paint() }, 'ลองใหม่'));
  }

  /* ---------- ผลสอบ ---------- */
  const legend = () => h('p', { class: 'tc-key' }, h('i', { class: 'was' }), 'ก่อนเรียน ', h('i', { class: 'ok' }), 'หลังเรียน');
  const now = (a, b) => h('p', { class: 'tc-two num' }, a != null && h('span', {}, `${a}%`), a != null && b != null && icon('next', 13), b != null && h('b', {}, `${b}%`));
  const unitBars = (list) => h('ul', { class: 'tc-units' }, units.map((u) => {
    const p = (k) => { const x = list.map((s) => s[k]?.u[u.id]).filter(Boolean); return x.length ? pct(x.reduce((a, r) => a + r[0], 0), x.reduce((a, r) => a + r[1], 0)) : null; };
    return h('li', {}, h('span', {}, `${u.id} ${u.name}`), now(p('pre'), p('post')), shift(p('pre'), p('post')));
  }));
  function tests() {
    const list = here();
    if (!list.length) return [empty()];
    const got = { pre: list.filter((s) => s.pre), post: list.filter((s) => s.post) };
    if (!got.pre.length && !got.post.length) return [h('p', { class: 'card tc-empty' }, 'ยังไม่มีนักเรียนส่งแบบทดสอบ'), years()];
    const line = (name, fn) => h('tr', {}, h('th', { scope: 'row' }, name), ['pre', 'post'].map((k) => h('td', { class: 'num' }, got[k].length ? fn(got[k].map((s) => s[k].s)) : '–')));
    const both = list.filter((s) => s.pre && s.post);
    const gain = both.map((s) => s.post.s - s.pre.s);
    if (!got[deep].length) deep = got.post.length ? 'post' : 'pre';
    const hit = (k, it) => { const x = got[k].map((s) => s[k].m[it.n - 1]).filter((v) => v === '1' || v === '0'); return x.length ? pct(x.filter((v) => v === '1').length, x.length) : null; };
    const items = data.items.map((it) => ({ ...it, pre: hit('pre', it), post: hit('post', it) })).filter((it) => it.pre != null || it.post != null).sort((a, b) => a.n - b.n);
    const hard = items.filter((it) => it[deep] != null).sort((a, b) => a[deep] - b[deep] || a.n - b.n)[0];
    if (!items.some((it) => it.n === pickItem)) pickItem = 0;
    const of = list.map((s) => s.pre || s.post).find(Boolean).of;
    const rows = [['pre', 'was'], ['post', 'now']].filter(([k]) => got[k].length).map(([k, cls]) => { const scores = got[k].map((s) => s[k].s); return { k, cls, scores, avg: mean(scores) }; });
    const name = (k) => (k === 'pre' ? 'ก่อนเรียน' : 'หลังเรียน');
    const at = (i) => rows.map((r) => `${name(r.k)} ${r.scores.filter((s) => s === i).length} คน`).join(' · ');
    const told = h('p', { class: 'tc-read', role: 'status' });
    const up = both.length ? mean(gain) : 0;

    const card = h('div', { class: 'tc-item' });
    const cells = items.map((it) => h('button', { type: 'button', class: `num ${shade(it[deep])}`, 'aria-label': `ข้อ ${it.n} ตอบถูก ${it[deep] ?? '–'}%`, onclick: () => open(it) }, it.n));
    function open(it) {
      pickItem = it === hard ? 0 : it.n;
      cells.forEach((b, i) => b.setAttribute('aria-pressed', String(items[i] === it)));
      card.replaceChildren(h('header', {}, h('b', {}, `ข้อ ${it.n}`), it === hard && h('span', {}, 'ผิดมากที่สุด'), now(it.pre, it.post)), h('p', {}, it.q), h('p', { class: 'key' }, icon('tick', 16), h('span', {}, it.key)), it.clip && h('small', {}, `เนื้อหาอยู่ในคลิป ${it.clip}`));
    }
    if (items.length) open(items.find((it) => it.n === pickItem) ?? hard);
    return [
      h('section', { class: 'card tc-box' }, h('h2', {}, `คะแนนกระจายอย่างไร (เต็ม ${of})`), both.length > 0 && h('p', { class: 'tc-gain' }, h('b', { class: 'num' }, `${up < 0 ? '−' : '+'}${f2(Math.abs(up))}`), h('span', {}, `คะแนนเฉลี่ยที่${up < 0 ? 'ลดลง' : 'เพิ่มขึ้น'}`, h('small', {}, `จาก ${both.length} คนที่สอบครบสองครั้ง ดีขึ้น ${gain.filter((g) => g > 0).length} คน`))),
        legend(), spread(rows, of, (i) => `${i} คะแนน ${at(i)}`, (i) => told.replaceChildren(h('b', {}, `${i} คะแนน`), h('span', {}, at(i)))),
        h('div', { class: 'tc-x', 'aria-hidden': 'true' }, [0, of / 4, of / 2, (3 * of) / 4, of].map((v) => h('span', {}, Number.isInteger(v) ? v : ''))), told,
        h('table', {}, h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col' }, 'ก่อนเรียน'), h('th', { scope: 'col' }, 'หลังเรียน'))),
          h('tbody', {}, line('ผู้เข้าสอบ', (x) => `${x.length} คน`), line('ค่าเฉลี่ย', (x) => f2(mean(x))), line('S.D.', (x) => f2(sd(x))), line('ต่ำสุด–สูงสุด', (x) => `${Math.min(...x)}–${Math.max(...x)}`)))),
      h('section', { class: 'card tc-box' }, h('h2', {}, 'ตอบถูกรายหน่วย'), legend(), unitBars(list)),
      items.length > 0 && h('section', { class: 'card tc-box' }, h('h2', {}, 'ตอบถูกรายข้อ'),
        got.pre.length > 0 && got.post.length > 0 && h('div', { class: 'rank-toggle' }, ['pre', 'post'].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === deep), onclick: () => { const y = scrollY; deep = k; paint(); scrollTo(0, y); } }, name(k)))),
        h('div', { class: 'tc-cells' }, cells), scale(), card),
      years(),
    ];
  }

  /* ---------- ตั้งค่า ---------- */
  function careBox() {
    const c = data.care;
    if (!c) return null;
    const bad = trouble();
    const day = (t) => (t ? `${new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : 'ยังไม่มี');
    const note = h('p', { class: 'mut', role: 'status' });
    const go = h('button', { type: 'button', class: 'btn2', onclick: async () => {
      go.disabled = true;
      note.textContent = 'กำลังดูแลระบบ อาจใช้เวลาราว 1 นาที…';
      const r = await ask({ action: 'tcare' }, 120000);
      if (r.ok) { data.care = r.care; data.at = Date.now(); const y = scrollY; paint(); scrollTo(0, y); return; }
      go.disabled = false;
      note.textContent = r.error === 'busy' ? 'ระบบกำลังทำงานอยู่แล้ว รอสักครู่' : 'ยังไม่สำเร็จ ลองใหม่อีกครั้ง';
    } }, 'ดูแลระบบตอนนี้');
    const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, v));
    return h('section', { class: 'card tc-box tc-care' }, h('h2', {}, 'ระบบดูแลอัตโนมัติ'),
      h('p', { class: bad.length ? 'state bad' : 'state' }, icon(bad.length ? 'bell' : 'tick', 18), h('span', {}, bad.length ? bad.join(' · ') : 'ปกติดี ครูไม่ต้องทำอะไร')),
      h('p', { class: 'mut' }, 'ทำงานเองทุกคืน สำรองข้อมูลทุกสัปดาห์ และย้ายเหตุการณ์ที่เกิน 30 วันเข้าไฟล์คลัง ไฟล์เต็มก็เปิดไฟล์ใหม่ให้เอง ดูได้จากแผ่นสารบัญในชีต'),
      h('dl', {}, row('ดูแลล่าสุด', day(c.at)), row('สำรองล่าสุด', day(c.backup)), row('ชีตใช้พื้นที่', c.pct == null ? '–' : `${c.pct}%`), row('เหตุการณ์ในชีต', c.live.toLocaleString('en-US')), row('เหตุการณ์ในคลัง', c.kept.toLocaleString('en-US'))), go, note);
  }
  function settings() {
    const c = data.config;
    const say = h('p', { class: 'tc-say', role: 'status' });
    const send = async (box, key, value) => {
      box.forEach((b) => { b.disabled = true; });
      say.textContent = 'กำลังบันทึก…';
      const r = await ask({ action: 'tset', key, value });
      box.forEach((b) => { b.disabled = false; });
      if (r.ok) data.config = r.config;
      say.textContent = r.ok ? 'บันทึกแล้ว' : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง';
      return r.ok;
    };
    const choose = (name, hint, key, options) => {
      const bs = options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(c[key] === v), onclick: async () => { if (await send(bs, key, v)) bs.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === data.config[key]))); } }, text));
      return h('div', { class: 'tc-set' }, h('h3', {}, name), h('p', {}, hint), h('div', { class: 'rank-toggle', role: 'group', 'aria-label': name }, bs));
    };
    const times = [...new Set([0, 20, 30, 40, 50, 60, Number(c.minutes)])].sort((a, b) => a - b);
    const time = h('select', { 'aria-label': 'เวลาสอบ', onchange: async () => { if (!await send([time], 'minutes', time.value)) time.value = data.config.minutes; } }, times.map((m) => h('option', { value: m, selected: m === Number(c.minutes) }, m ? `${m} นาที` : 'ไม่จับเวลา')));
    const news = h('textarea', { rows: 3, maxlength: 200, placeholder: 'เช่น สอบหลังเรียนวันศุกร์นี้', 'aria-label': 'ประกาศถึงนักเรียน' }, c.news);
    const post = h('button', { type: 'button', class: 'btn', onclick: () => send([post, news], 'news', news.value) }, 'บันทึกประกาศ');
    const YN = [['เปิด', 'เปิด'], ['ปิด', 'ปิด']];
    return [say,
      h('section', { class: 'card tc-box' }, h('h2', {}, 'แบบทดสอบ'),
        choose('สอบก่อนเรียน', 'ถ้าเปิด นักเรียนต้องสอบก่อนจึงเริ่มคลิปแรกได้', 'pre', YN),
        choose('สอบหลังเรียน', 'เลือกว่าใครสอบได้', 'post', [['ปิด', 'ปิด'], ['เปิด', 'คนที่เรียนครบ'], ['ทุกคน', 'ทุกคน']]),
        choose('ดูเฉลยรายข้อ', 'เห็นเฉพาะคนที่ส่งแบบทดสอบหลังเรียนแล้ว', 'key', YN),
        h('div', { class: 'tc-set' }, h('h3', {}, 'เวลาสอบ'), h('p', {}, 'ใช้กับคนที่เริ่มสอบหลังจากนี้'), time)),
      h('section', { class: 'card tc-box' }, h('h2', {}, 'ประกาศถึงนักเรียน'), h('p', { class: 'mut' }, 'ขึ้นที่กระดิ่งในแอป ถ้าจะเอาออก ให้ลบข้อความแล้วบันทึก'), news, post),
      h('section', { class: 'card tc-box' }, h('h2', {}, 'ห้องเรียน'),
        choose('อันดับรายคน', 'ถ้าปิด นักเรียนเห็นเฉพาะอันดับระหว่างห้อง', 'rank', YN),
        choose('รับข้อมูลการเรียน', 'ปิดเมื่อจบภาคเรียน คำตอบใหม่จะไม่เข้าชีต', 'open', YN)),
      careBox(),
      h('button', { type: 'button', class: 'btn2', onclick: leave }, 'ออกจากระบบครู'),
      h('p', { class: 'app-ver' }, stamp(L(false, true))[0], h('span', { class: 'v' }, stamp(L(false, true))[1]))];
  }

  const SCREENS = { view: overview, people, tests, set: settings };
  function paint() {
    const id = location.hash.slice(1);
    const one = id.startsWith('s-') ? data.students.find((s) => `s-${s.id}` === id) : null;
    const at = one ? 'people' : SCREENS[id] ? id : 'view';
    const name = TABS.find((t) => t[0] === at)[1];
    links.forEach((a, i) => { if (TABS[i][0] === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = `${name} · ครู · SocBite`;
    if (room && !rooms().includes(room)) room = '';
    const bar = view.querySelector('.tc-chips')?.scrollLeft ?? 0;
    look.disconnect();
    near.clear();
    view.replaceChildren(h('div', { class: `hub teach${one ? ' me-page' : ''}` }, (one ? person(one) : [head(name), at !== 'set' && era(), at !== 'set' && picker(), ...SCREENS[at]()]).flat()));
    if (at === 'view') { eye.disconnect(); watchPics(view); }
    const chips = view.querySelector('.tc-chips');
    if (chips) chips.scrollLeft = bar;
  }
  let spot = 0;
  let was = location.hash;
  addEventListener('hashchange', () => {
    const back = was.startsWith('#s-') && location.hash === '#people';
    was = location.hash;
    paint();
    scrollTo(0, back ? spot : 0);
    if (!back) view.focus({ preventScroll: true });
  });
  // จำตำแหน่งรายชื่อ กลับจากหน้ารายคนแล้วอยู่ที่เดิม
  addEventListener('click', (e) => { if (e.target.closest?.('.tc-people a')) spot = scrollY; }, true);

  if (!data) {
    view.replaceChildren(waiting('กำลังเปิดข้อมูลห้องเรียน…'));
    const r = await ask({ action: 'tdata' });
    if (!r.ok) {
      if (r.error !== 'login_again') view.replaceChildren(h('div', { class: 'message', role: 'alert' }, h('h1', {}, 'เปิดข้อมูลไม่สำเร็จ'), h('p', {}, 'ลองเช็กอินเทอร์เน็ต แล้วกดลองใหม่'), h('button', { type: 'button', class: 'btn2', onclick: () => location.reload() }, 'ลองใหม่')));
      return;
    }
    data = r.data;
  }
  paint();
  warm();
}
