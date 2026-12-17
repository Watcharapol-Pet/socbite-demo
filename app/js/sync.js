// ส่งคำตอบและความคืบหน้าเข้าชีตของครูเป็นชุด
// ทุกอย่างอยู่ในเครื่องก่อนเสมอ เน็ตหลุดหรือปิดแอปก็ส่งต่อได้ ชุดที่ส่งซ้ำใช้เลขเดิม ตัวกลางจึงไม่นับซ้ำ
import { account, call, renew } from './account.js';
import { adopt, delivered, dropMe, parcel, signMe } from './me.js';
import { clear, drop, load, read, save, savedEps, write } from './store.js';

const MAX = 200;                                   // เหตุการณ์ต่อชุด
const pause = () => 40000 + Math.random() * 20000; // แต่ละเครื่องส่งไม่พร้อมกัน
const listeners = new Set();
let status = 'saved';    // saved ส่งครบ · sending กำลังส่ง · waiting รอส่ง · login ต้องเข้าใหม่ · closed ครูปิดรับ
let timer = 0;
let running = null;
let oldServer = false;   // ตัวกลางรุ่นก่อนยังไม่รับโปรไฟล์ เก็บในเครื่องไว้ก่อน

const boxKey = () => `socdemo.out.${account().profile.year}.${account().profile.id}`;
const box = () => read(boxKey()) ?? { device: newId(), seq: 0, sent: {}, pending: null };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

const FIELDS = ['round', 'step', 'finished', 'clip', 'quizAt', 'confidence', 'medalAt', 'xp', 'cards'];
const bare = (s) => Object.fromEntries(FIELDS.map((k) => [k, s[k]]));
// ลายเซ็นของความคืบหน้า ไม่นับวินาทีของคลิปที่เปลี่ยนตลอดเวลา
const sign = (s) => JSON.stringify([s.round, s.step, !!s.finished, s.clip?.passed ?? [], s.quizAt, s.confidence ?? null, s.medalAt ?? null, Object.entries(s.xp ?? {}).sort(), [...(s.cards ?? [])].sort()]);

function setStatus(next) {
  status = next;
  listeners.forEach((fn) => fn(next));
}
export function onStatus(fn) { listeners.add(fn); fn(status); return () => listeners.delete(fn); }

// มีอะไรยังไม่ได้ส่งบ้าง · leaving = กำลังปิดหน้า ให้ส่งวินาทีของคลิปไปด้วย
function collect(b, leaving) {
  const parts = {};
  let room = MAX;
  for (const ep of savedEps()) {
    const s = load(ep);
    const done = b.sent[ep] ?? { n: 0, s: '', at: 0 };
    const from = Math.min(done.n, s.events.length);
    const to = Math.min(s.events.length, from + room);
    const moved = leaving && Math.abs((s.clip?.at ?? 0) - (done.at ?? 0)) > 5;
    if (to > from || moved || (sign(s) !== done.s && (s.step > 0 || s.round > 1))) {
      parts[ep] = { from, to, state: bare(s) };
      room -= to - from;
    }
  }
  const me = oldServer ? null : parcel();
  const changed = me && signMe(me) !== (b.sentMe ?? signMe({}));
  return Object.keys(parts).length || changed ? { parts, me: changed ? me : null } : null;
}

async function push(leaving) {
  for (let turn = 0; turn < 20; turn += 1) {
    const me = account();
    if (!me) return false;
    const b = box();
    if (!b.pending) {
      const todo = collect(b, leaving);
      if (!todo) { setStatus('saved'); return true; }
      b.pending = { seq: b.seq + 1, ...todo };
      write(boxKey(), b);
    }
    const { seq, parts, me: mine } = b.pending;
    setStatus('sending');
    const events = Object.entries(parts).flatMap(([ep, p]) =>
      (load(ep)?.events ?? []).slice(p.from, p.to).map((e, i) => ({ ...e, eid: `${b.device.slice(0, 8)}-${seq}-${ep}-${i}` })));
    const progress = Object.entries(parts).map(([ep, p]) => ({ ep, state: p.state }));
    const res = await call({ action: 'sync', token: me.token, device: b.device, seq, events, progress, ...(mine && { me: mine }) }, { last: leaving });
    if (account() !== me) return false;
    if (!res.ok) {
      setStatus(res.error === 'login_again' ? 'login' : res.error === 'closed' ? 'closed' : 'waiting');
      return false;
    }
    for (const [ep, p] of Object.entries(parts)) b.sent[ep] = { n: p.to, s: sign(p.state), at: p.state.clip?.at ?? 0 };
    if (mine && res.me) {
      delivered(mine);
      b.sentMe = signMe({ ...mine, dirty: 0 });
    } else if (mine) oldServer = true;
    write(boxKey(), { ...b, seq, pending: null });
  }
  return false;
}

// เปิดแอปสองแท็บ ให้ส่งทีละแท็บ
const alone = (fn) => (navigator.locks ? navigator.locks.request('socdemo.sync', fn) : fn());

// เปิดหน้าจากข้อมูลในเครื่องไปก่อน ระหว่างรอคำตอบจากชีต ห้ามส่งของขึ้นไปสวนกัน ไม่อย่างนั้นคำตอบเก่าจะทับของใหม่
let gate = null;
export function holdFor(job) { gate = job.then(() => { gate = null; }); }

export function flush(leaving = false) {
  if (!account()) return Promise.resolve(true);
  if (gate) return leaving ? Promise.resolve(false) : gate.then(() => flush());
  running ??= alone(() => push(leaving)).catch((err) => { console.error(err); setStatus('waiting'); return false; }).finally(() => { running = null; });
  return running;
}

export function start() {
  const loop = () => { clearTimeout(timer); timer = setTimeout(() => flush().then(loop), pause()); };
  loop();
  flush();
  addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
}

const ahead = (a, b) => (a.round !== b.round ? a.round > b.round : a.step !== b.step ? a.step > b.step : (a.quizAt ?? 0) >= (b.quizAt ?? 0));

// รวมความคืบหน้าจากชีตเข้ากับในเครื่อง (เรียนต่อจากเครื่องอื่น)
export function receive({ progress, me, exam, profile, news }) {
  renew(profile);
  if (news != null) write('news', { text: news }, true);
  adopt(me);
  if (exam) write('exam', exam, true);
  const b = box();
  for (const [ep, far] of Object.entries(progress ?? {})) {
    if (!/^\d{2}$/.test(ep) || !far?.xp) continue;
    const near = load(ep);
    const unsent = near && sign(near) !== b.sent[ep]?.s;
    let state = far;
    if (unsent) {
      const xp = { ...far.xp };
      for (const [k, v] of Object.entries(near.xp)) xp[k] = Math.max(xp[k] ?? 0, v);
      state = { ...(ahead(near, far) ? bare(near) : far), xp, cards: near.cards, medalAt: far.medalAt ?? near.medalAt };
    }
    save(ep, { ...state, events: near?.events ?? [] });
    b.sent[ep] = { n: b.sent[ep]?.n ?? 0, s: sign(far), at: far.clip?.at ?? 0 };
  }
  write(boxKey(), b);
}

// ออกจากระบบ: ส่งครบแล้วจึงลบของในเครื่อง ถ้ายังไม่ครบเก็บไว้ส่งตอนเข้าใหม่
export async function finishUp() {
  const limit = new Promise((r) => { setTimeout(r, 12000, false); });
  if (running) await Promise.race([running, limit]);
  return Promise.race([flush(), limit]);
}
export function wipe() {
  savedEps().forEach(clear);
  if (box().sentMe && !oldServer) dropMe();   // ยังไม่เคยขึ้นชีต เก็บไว้ก่อน ไม่อย่างนั้นโปรไฟล์จะหาย
  drop('room', true);
  drop('exam', true);
  drop('news', true);
  drop('notices', true);
  write(boxKey(), { ...box(), sent: {}, pending: null });
}
