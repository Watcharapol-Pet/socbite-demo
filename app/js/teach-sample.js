// ข้อมูลสมมติของแดชบอร์ดครู ใช้ดูหน้าตาในเครื่องครูเท่านั้น
export function data() {
  let seed = 7;
  const r = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const items = Array.from({ length: 20 }, (_, i) => ({ n: i + 1, unit: String(1 + Math.floor(i / 4)), clip: String(1 + Math.floor((i * 3) / 4)).padStart(2, '0'), q: `ตัวอย่างคำถามข้อที่ ${i + 1} ของแบบทดสอบ ข้อความจริงมาจากชีตของครู`, key: `ตัวอย่างคำตอบที่ถูกของข้อ ${i + 1}` }));
  const test = (good) => {
    const m = items.map((it) => (r(100) < good - it.n ? 1 : 0));
    const u = {};
    items.forEach((it, i) => { const x = u[it.unit] ??= [0, 0]; x[0] += m[i]; x[1] += 1; });
    return { s: m.reduce((a, b) => a + b, 0), of: 20, u, t: 600 + r(900), away: r(10) ? r(2) : 4, m: m.join('') };
  };
  const students = Array.from({ length: 150 }, (_, i) => {
    const on = r(12) > 0;
    const n = on ? Math.min(15, r(19)) : 0;
    const clips = {};
    for (let k = 1; k <= n; k += 1) clips[String(k).padStart(2, '0')] = 9;
    if (on && n < 15) clips[String(n + 1).padStart(2, '0')] = 2;
    const no = i % 30;
    const weak = r(9) === 0;
    const habit = Object.keys(clips).slice(-3).map((ep) => ({ ep, a: 22, f: weak ? 4 : r(2), fw: weak ? 2 + r(2) : 0, n: 6, c: weak ? 1 + r(3) : 4 + r(3), lv: 3 + r(3), s: weak ? r(3) : 0, g: weak ? 1 : 0, b: weak ? r(2) : 0 }));
    return { id: String(90001 + i), name: 'นักเรียน', last: `ตัวอย่าง ${i + 1}`, room: `ม.5/${1 + Math.floor(i / 30)}`, sec: no < 15 ? '1' : '2', no: String((no % 15) + 1), ord: no + 1, on, xp: n * 34, clips,
      seen: on ? Date.now() - r(12) * 864e5 : 0, nick: on && r(3) ? 'ชื่อเล่น' : '', phone: on && r(2) ? '0800000000' : '', line: '', mins: n * 7, habit: on ? habit : undefined, pre: on && r(15) ? test(52) : undefined, post: n === 15 && r(3) ? test(88) : undefined };
  });
  return { at: Date.now(), care: { at: Date.now() - 8 * 36e5, err: [], pct: 4.2, backup: Date.now() - 3 * 864e5, files: 1, kept: 61240, live: 8120, lost: 0, version: 10 }, terms: [{ key: '2568/2', n: 146, pre: 41.5, npre: 140, post: 68.2, npost: 131, gain: 26.4, both: 130 }, { key: '2569/2', n: 150, pre: 47.1, npre: 120, post: 77.8, npost: 40, gain: 30.2, both: 38 }], students, items, config: { year: '2569', term: '2', open: 'เปิด', rank: 'เปิด', pre: 'เปิด', post: 'เปิด', key: 'ปิด', minutes: 40, news: '' } };
}
// รูปและหน้าฉันตัวอย่าง ใช้ภาพวาดที่มีอยู่ในแอป
const pic = (id) => (Number(id) % 4 ? `assets/scenes/face-${1 + (Number(id) % 5)}.webp` : '');
function one(id, now) {
  const s = now.students.find((x) => x.id === id);
  const days = {}; const spent = {}; const gain = {};
  if (s.on) for (let i = 0; i < 24; i += 1) {
    if ((i * 7 + Number(id)) % 5 > 2 && i > 1) continue;
    const d = new Date(s.seen - i * 864e5);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days[k] = 8 + ((i * 13 + Number(id)) % 50); spent[k] = days[k] * 22; gain[k] = 30;
  }
  const progress = Object.fromEntries(Object.entries(s.clips).map(([ep, v]) => [ep, { round: 1, step: v === 9 ? 5 : v, finished: v === 9, medalAt: v === 9 ? '2026-12-10' : null, xp: { a: 34 }, cards: v === 9 ? ['x'] : [] }]));
  return { ok: true, me: { nick: s.nick, bio: s.nick ? 'ตัวอย่างข้อความแนะนำตัว' : '', phone: s.phone, line: '', photo: pic(id), cover: '', days, spent, gain, medals: {} }, progress, habit: s.on ? { d: Object.fromEntries(Object.keys(days).map((k) => [k, 1])), e: Object.fromEntries(Object.keys(s.clips).map((ep, i) => [ep, { w: 2, r: i % 3 ? 1 : 2, n: 6, c: i % 4 ? 5 : 2, lv: 3 + (i % 3), s: [], f: 0, fw: 0, a: 20, g: i % 4 ? 0 : 1, b: i % 8 ? 0 : 1 }])) } : null };
}
export async function answer({ action, key, value, ids, id, term }, now) {
  if (action === 'tset') return { ok: true, config: { ...now.config, [key]: value } };
  if (action === 'tpics') return { ok: true, pics: Object.fromEntries(ids.map((x) => [x, pic(x)])) };
  if (action === 'tone') return one(id, now);
  if (action === 'tcare') return { ok: true, care: { ...now.care, at: Date.now() } };
  return { ok: true, data: data() };
}
