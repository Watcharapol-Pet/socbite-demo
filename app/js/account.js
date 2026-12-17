// ใครกำลังใช้แอป และคุยกับตัวกลางของครู
import { API, DEMO } from './config.js';
import { setOwner } from './store.js';

const KEY = 'socdemo.account';
let me = null;   // { token, profile: { id, name, room, no, year, term } }

// ส่งคำสั่งไปตัวกลาง ได้ { ok: true, ... } หรือ { ok: false, error } เสมอ · error 'offline' = ติดต่อไม่ได้
export async function call(body, { wait = 30000, last = false } = {}) {
  if (DEMO) return { ok: false, error: 'offline' };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  try {
    const text = JSON.stringify(body);
    // ส่งเป็นข้อความธรรมดา เพราะ Apps Script ไม่รับคำขอแบบที่ต้องถามก่อน
    const res = await fetch(API, { method: 'POST', body: text, signal: stop.signal, credentials: 'omit', keepalive: last && text.length < 20000 });
    const data = await res.json();
    return data && typeof data === 'object' ? data : { ok: false, error: 'server_error' };
  } catch { return { ok: false, error: 'offline' }; } finally { clearTimeout(timer); }
}

const stores = () => [() => localStorage, () => sessionStorage];

function use(account) {
  me = account;
  setOwner(account && `${account.profile.year}.${account.profile.id}`);
  return me;
}

export const account = () => me;

export function restore() {
  for (const at of stores()) {
    try {
      const a = JSON.parse(at().getItem(KEY));
      if (a?.token && a.profile?.id) return use(a);
    } catch { /* ไม่เคยเข้าสู่ระบบ */ }
  }
  return use(null);
}

// remember = จำไว้ในเครื่อง · ไม่จำ = อยู่จนปิดแท็บ
export function signIn({ token, profile }, remember) {
  forget();
  try { (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ token, profile })); } catch { /* อยู่ได้จนรีเฟรช */ }
  return use({ token, profile });
}

// ครูแก้ชื่อ ห้อง ตอน หรือเลขที่ในชีต
export function renew(profile) {
  if (!me || !profile || profile.id !== me.profile.id || profile.year !== me.profile.year) return;
  me.profile = profile;
  for (const at of stores()) { try { if (at().getItem(KEY)) at().setItem(KEY, JSON.stringify(me)); } catch { /* อยู่ได้จนรีเฟรช */ } }
}

export function forget() {
  for (const at of stores()) { try { at().removeItem(KEY); } catch { /* ไม่มีอะไรให้ลบ */ } }
  use(null);
}

// เลขกับรหัสที่นักเรียนติ๊กให้จำ อยู่ในเครื่องนี้เท่านั้น ยังอยู่หลังออกจากระบบ · ไม่ใช้กับครู
const SAVED = 'socdemo.login';
export function savedLogin() {
  try { const s = JSON.parse(localStorage.getItem(SAVED)); return /^\d{5}$/.test(s?.id) && /^\d{6}$/.test(s.pin) ? s : null; } catch { return null; }
}
export function keepLogin(id, pin) {
  try { if (id) localStorage.setItem(SAVED, JSON.stringify({ id, pin })); else localStorage.removeItem(SAVED); } catch { /* เครื่องไม่ให้เก็บ พิมพ์เองครั้งหน้า */ }
}
