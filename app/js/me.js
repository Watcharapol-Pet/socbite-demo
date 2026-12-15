// โปรไฟล์ วันที่เข้าเรียน XP รายวัน และเหรียญรางวัลของผู้เรียน เก็บในเครื่องและส่งขึ้นชีต (ช่อง me ใน sync.js)
// edit = สิ่งที่นักเรียนพิมพ์เอง · dirty = เลขครั้งที่แก้ซึ่งยังไม่ได้ส่ง
import { drop, load, read, savedEps, write } from './store.js';

const BLANK = { edit: { nick: '', bio: '', phone: '', line: '', photo: '', cover: '' }, dirty: 0, days: {}, gain: {}, spent: {}, medals: {} };
export const LIMIT = { nick: 20, bio: 100, phone: 10, line: 30, photo: 40000, cover: 45000 };   // ตรงกับ Code.gs
const PERFECT_RUN = 5;
const BREAK = 300;         // ห่างกันเกินกี่วินาทีถือว่าพัก ไม่นับเป็นเวลาเรียน
export const FIRST_DAY = 0; // ปฏิทินเริ่มวันอาทิตย์

const pad = (n) => String(n).padStart(2, '0');
export const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n)); };

const most = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b ?? {})) out[k] = Math.max(out[k] ?? 0, v); return out; };
const first = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b ?? {})) if (!out[k] || v < out[k]) out[k] = v; return out; };

const stored = () => { const m = { ...BLANK, ...read('me', true) }; return { ...m, edit: { ...BLANK.edit, ...m.edit } }; };
const keep = (m) => write('me', m, true);

// ตอบถูกตั้งแต่ครั้งแรกติดกัน 5 ข้อ (ไม่นับข้อทำนายและข้อเขียนตอบ)
function hotStreak(events) {
  let run = 0;
  return events.filter((e) => e.type === 'answer' && e.attempt === 1 && e.correct != null && e.kind !== 'predict')
    .some((e) => { run = e.correct ? run + 1 : 0; return run >= PERFECT_RUN; });
}

// เวลาเรียนต่อวัน (วินาที) = ช่วงห่างระหว่างกิจกรรมที่ต่อเนื่องกัน
function clockOf(events) {
  const out = {};
  events.forEach((e, i) => {
    const gap = i ? (Date.parse(e.at) - Date.parse(events[i - 1].at)) / 1000 : 0;
    if (gap > 0 && gap <= BREAK) { const d = dayOf(e.at); out[d] = (out[d] ?? 0) + gap; }
  });
  return Object.fromEntries(Object.entries(out).map(([d, s]) => [d, Math.round(s)]).filter(([, s]) => s > 0));
}

// นับวัน เวลา และ XP จากเหตุการณ์ในเครื่อง รวมกับที่ได้จากเครื่องอื่น
export function mine() {
  const m = stored();
  const days = {};
  const gain = {};
  const all = [];
  for (const ep of savedEps()) {
    const s = load(ep);
    const events = s?.events ?? [];
    all.push(...events);
    for (const e of events) { const d = dayOf(e.at); days[d] = Math.min(999, (days[d] ?? 0) + 1); }
    for (const [q, n] of Object.entries(s?.xp ?? {})) {
      const e = events.find((x) => x.type === 'answer' && x.q === q && x.correct !== false);
      if (e) { const d = dayOf(e.at); gain[d] = (gain[d] ?? 0) + n; }
    }
  }
  all.sort((a, b) => a.at.localeCompare(b.at));
  const out = { ...m, days: most(m.days, days), gain: most(m.gain, gain), spent: most(m.spent, clockOf(all)) };
  if (!out.medals.exact && hotStreak(all)) out.medals = { ...out.medals, exact: dayOf(Date.now()) };
  if (JSON.stringify(out) !== JSON.stringify(m)) keep(out);
  return out;
}

export function editProfile(edit) {
  const m = mine();
  const clean = Object.fromEntries(Object.keys(BLANK.edit).map((k) => [k, String(edit[k] ?? '').trim().slice(0, LIMIT[k])]));
  keep({ ...m, edit: clean, dirty: m.dirty + 1 });
}

// เหรียญที่ได้แล้วไม่หาย แม้ภายหลังเอาการ์ดออก
export function earn(keys) {
  const m = stored();
  const fresh = keys.filter((k) => !m.medals[k]);
  if (fresh.length) keep({ ...m, medals: { ...m.medals, ...Object.fromEntries(fresh.map((k) => [k, dayOf(Date.now())])) } });
}

/* ---------- ไฟต่อเนื่อง สถิติ ปฏิทิน ---------- */
export function streaks(days) {
  const today = dayOf(Date.now());
  let now = 0;
  // วันนี้ยังไม่ได้เรียน ไฟของเมื่อวานยังไม่ดับ
  for (let d = days[today] ? today : shift(today, -1); days[d]; d = shift(d, -1)) now += 1;
  let best = 0;
  let run = 0;
  let last = '';
  for (const d of Object.keys(days).sort()) { run = last && shift(last, 1) === d ? run + 1 : 1; best = Math.max(best, run); last = d; }
  return { now, best, today: !!days[today] };
}

// มีวันที่ได้ XP มากกว่าทุกวันก่อนหน้า
export function beatRecord(gain) {
  let best = 0;
  return Object.keys(gain).sort().some((d) => { const won = best > 0 && gain[d] > best; best = Math.max(best, gain[d]); return won; });
}

// ปฏิทินหนึ่งเดือน · back = ย้อนไปกี่เดือน · gap = ช่องว่างก่อนวันที่ 1
export function monthOf(days, back = 0) {
  const today = dayOf(Date.now());
  const d1 = new Date(new Date().getFullYear(), new Date().getMonth() - back, 1, 12);
  const count = new Date(d1.getFullYear(), d1.getMonth() + 1, 0).getDate();
  return { gap: (d1.getDay() - FIRST_DAY + 7) % 7, first: dayOf(d1), cells: Array.from({ length: count }, (_, i) => {
    const day = shift(dayOf(d1), i);
    const n = days[day] ?? 0;
    return { day, n, date: i + 1, today: day === today, later: day > today, level: !n ? 0 : n < 15 ? 1 : n < 50 ? 2 : 3 };
  }) };
}

/* ---------- ส่งและรับกับชีต ---------- */
// ส่งข้อความและรูปเฉพาะตอนนักเรียนแก้ ครูลบในชีตแล้วจึงไม่กลับมาเอง
export function parcel() {
  const { edit, dirty, days, gain, spent, medals } = mine();
  return { ...(dirty && { edit }), days, gain, spent, medals, dirty };
}
export const signMe = ({ dirty = 0, days = {}, gain = {}, spent = {}, medals = {} }) => JSON.stringify([dirty, ...[days, gain, spent, medals].map((m) => Object.entries(m).sort())]);
export function delivered(p) {
  const m = stored();
  if (p.dirty && m.dirty === p.dirty) keep({ ...m, dirty: 0 });
}
// ไม่มีข้อมูล = ยังไม่เคยส่ง หรือตัวกลางรุ่นเก่า ใช้ของในเครื่องไปก่อน
export function adopt(far) {
  if (!far) return;
  const m = stored();
  const edit = m.dirty ? m.edit : Object.fromEntries(Object.keys(BLANK.edit).map((k) => [k, far[k] ?? m.edit[k] ?? '']));
  keep({ ...m, edit, days: most(m.days, far.days), gain: most(m.gain, far.gain), spent: most(m.spent, far.spent), medals: first(m.medals, far.medals) });
}
export const dropMe = () => drop('me', true);
