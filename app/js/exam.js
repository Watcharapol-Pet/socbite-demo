// แบบทดสอบก่อนเรียนและหลังเรียน · ข้อสอบและเฉลยอยู่ในชีตของครู ตัวกลางส่งมาเฉพาะคำถามตอนเริ่มสอบ และเป็นผู้ตรวจ
// สถานะ (exam) มากับ login load room · คำตอบที่ยังไม่ส่งเก็บในเครื่อง (test-pre / test-post) ปิดแอปแล้วทำต่อได้
import { account, call } from './account.js';
import { drop, read, write } from './store.js';
import { flush } from './sync.js';
import { isTrial } from './teacher.js';

export const NAME = { pre: 'แบบทดสอบก่อนเรียน', post: 'แบบทดสอบหลังเรียน' };
export const examState = () => read('exam', true);
const keep = (exam) => { if (exam) write('exam', exam, true); };

export const draft = (kind) => read(`test-${kind}`, true);
export const saveDraft = (kind, d) => write(`test-${kind}`, d, true);
export const forgetDraft = (kind) => drop(`test-${kind}`, true);

// ต้องสอบก่อนเรียนก่อนจึงเริ่มคลิปแรกได้
export const mustPre = () => { const e = examState(); return !!e?.pre.open && !e.pre.done; };
export const canPost = (allDone) => { const e = examState(); return !!e?.post.open && !e.post.done && (allDone || e.post.all); };

// ครูทดลองในเครื่อง ใช้ข้อสอบจากไฟล์ในเครื่องครู (เว็บจริงไม่มีไฟล์นี้) · เข้าสู่ระบบแล้วใช้ของชีต เว้นแต่ชีตยังเป็นรุ่นที่ไม่มีแบบทดสอบ
export const onTrial = () => { if (!isTrial) return false; const e = examState(); return !account() || !e || !!e.local; };
const trial = () => (onTrial() ? import('./exam-trial.js') : null);
const ask = async (body, opt) => {
  const t = await trial();
  return t ? t.answer(body) : call({ ...body, token: account()?.token }, opt);
};
export async function prepare() { const t = await trial(); if (t) keep(await t.state()); }

export async function begin(kind, clips) {
  if (kind === 'post') await flush();   // ให้คลิปที่เพิ่งจบขึ้นชีตก่อน
  const res = await ask({ action: 'examstart', kind, clips });
  if (!res.ok) return res;
  keep(res.exam);
  if (!res.items) return res;   // เคยส่งแล้วจากเครื่องอื่น
  const old = draft(kind);
  const same = old?.ticket === res.ticket;
  const d = {
    ticket: res.ticket, items: res.items, end: res.left == null ? null : Date.now() + res.left * 1000, from: same ? old.from : Date.now(),
    at: same ? old.at : 0, answers: same ? old.answers : {}, sec: same ? old.sec : {}, away: same ? old.away : 0,
  };
  saveDraft(kind, d);
  return { ok: true, draft: d };
}

// เฉลยรายข้อ ตัวกลางให้เฉพาะคนที่ส่งหลังเรียนแล้ว
export const answerKey = () => ask({ action: 'examkey' });

// ส่งซ้ำได้ ตัวกลางใช้ผลแรกเสมอ
export async function submit(kind) {
  const d = draft(kind);
  const res = await ask({ action: 'examsend', ticket: d.ticket, answers: d.answers, sec: d.sec, used: d.used, away: d.away, ended: d.over }, { wait: 45000 });
  if (res.ok) { keep(res.exam); forgetDraft(kind); }
  return res;
}
