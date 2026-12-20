// เก็บข้อมูลในเครื่องของผู้เรียน (localStorage) แยกตามคนที่เข้าสู่ระบบ
// ถ้าเครื่องไม่ยอมให้เก็บ แอปยังเรียนได้ตามปกติ แค่จำได้จนกว่าจะปิดหน้า
const memory = new Map();
let owner = '';   // ว่าง = ครูทดลองโดยไม่เข้าสู่ระบบ

// mine = เก็บแยกตามคนที่เข้าสู่ระบบ
const full = (name, mine) => (mine ? `socdemo.v1.${owner}${name}` : name);

export function read(name, mine) {
  const key = full(name, mine);
  if (memory.has(key)) return JSON.parse(memory.get(key));
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data && typeof data === 'object' ? data : null;
  } catch { return null; }
}

export function write(name, data, mine) {
  const key = full(name, mine);
  const text = JSON.stringify(data);
  try { localStorage.setItem(key, text); memory.delete(key); } catch (err) {
    memory.set(key, text);
    console.warn('บันทึกในเครื่องไม่ได้', err);
  }
}

export function drop(name, mine) {
  const key = full(name, mine);
  memory.delete(key);
  try { localStorage.removeItem(key); } catch { /* ไม่มีอะไรให้ลบ */ }
}

// ลบข้อมูลในเครื่องของคนหนึ่งทั้งหมด (ใช้ตอนบัญชีเพิ่งตั้งรหัสครั้งแรกและหลังบ้านยังไม่มีความคืบหน้า = ข้อมูลในเครื่องเป็นของคนเก่าที่เคยใช้เลขนี้)
export function forgetUser(id) {
  const head = `socdemo.v1.${id}.`;
  for (const k of [...memory.keys()]) if (k.startsWith(head)) memory.delete(k);
  try { Object.keys(localStorage).filter((k) => k.startsWith(head)).forEach((k) => localStorage.removeItem(k)); } catch { /* ไม่มีอะไรให้ลบ */ }
}

export const setOwner = (name) => { owner = name ? `${name}.` : ''; };
const prefix = () => `socdemo.v1.${owner}ep`;

export const load = (ep) => read(prefix() + ep);
export const save = (ep, data) => write(prefix() + ep, data);
export const clear = (ep) => drop(prefix() + ep);

// คลิปทั้งหมดที่คนนี้มีข้อมูลในเครื่อง
export function savedEps() {
  let keys = [...memory.keys()];
  try { keys = [...keys, ...Object.keys(localStorage)]; } catch { /* ใช้เท่าที่จำได้ */ }
  return [...new Set(keys.filter((k) => k.startsWith(prefix())).map((k) => k.slice(prefix().length)))].filter((ep) => /^\d{2}$/.test(ep)).sort();
}
