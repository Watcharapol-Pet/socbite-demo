// ชั้นเหรียญ 12 เหรียญ (ภาพใน assets/medals) · won = เงื่อนไขที่ได้ · ไม่มี won = ยังไม่เปิด รอส่วนที่เกี่ยวข้องสร้างเสร็จ
import { beatRecord, earn, streaks } from './me.js';
import { examState } from './exam.js';
import { lastRoom } from './room.js';

const ofUnit = (me, id) => me.all.filter((c) => c.unit === id);
const unitDone = (me, id) => ofUnit(me, id).length > 0 && ofUnit(me, id).every((c) => c.state === 'done');

import {L} from './lang.js';
const MEDALS = [
  { key: 'first', name: L('ก้าวแรก','First step'), how: L('จบคลิปแรก','Finish your first lesson'), won: (me) => me.done.length > 0 },
  { key: 'exact', name: L('ตอบเป๊ะ','Spot on'), how: L('ถูก 5 ข้อติด','Get 5 correct in a row'), won: () => false },   // me.js ตัดสินจากลำดับคำตอบ
  { key: 'streak', name: L('ไฟไม่ดับ','On fire'), how: L('เรียน 7 วันติด','Study 7 days in a row'), won: (me, my) => streaks(my.days).best >= 7 },
  { key: 'collector', name: L('นักสะสม','Collector'), how: L('เก็บการ์ด 10 ใบ','Save 10 cards'), won: (me) => me.cards >= 10 },
  { key: 'mpc', name: L('กรรมการ กนง.','MPC member'), how: L('จบหน่วย 3','Complete unit 3'), won: (me) => unitDone(me, '3') },
  { key: 'fiscal', name: L('รัฐมนตรีคลัง','Finance Minister'), how: L('จบหน่วย 4','Complete unit 4'), won: (me) => unitDone(me, '4') },
  { key: 'record', name: L('สถิติใหม่','Personal best'), how: L('XP ใน 1 วันมากกว่าที่เคย','Beat your daily XP record'), won: (me, my) => beatRecord(my.gain) },
  { key: 'room', name: L('ห้องนักนโยบาย','Policy team'), how: L('ห้องเรียนจบ 80%','Reach 80% class completion'), won: () => { const g = lastRoom()?.goal; return !!g && g.percent >= g.target; } },
  { key: 'news', name: L('นักวิเคราะห์ข่าว','News analyst'), how: L('วิเคราะห์ข่าวถูก 5 ข้อ','Answer 5 news questions correctly') },
  { key: 'perfect', name: L('แม่นยำ 100%','Perfect score'), how: L('ควิซถูกครั้งแรกทั้งหน่วย','Ace a unit on the first try'), won: (me) => me.done.some((c) => unitDone(me, c.unit) && ofUnit(me, c.unit).every((x) => x.clean)) },
  { key: 'global', name: L('พลเมืองโลก','Global citizen'), how: L('จบทั้ง 5 หน่วย','Complete all 5 units'), won: (me) => me.done.length === me.all.length },
  { key: 'champ', name: L('ผู้พิชิต SocBite','SocBite champion'), how: L('หลังเรียน 18/20','Score 18/20 on the post-test'), won: () => { const r = examState()?.post.done; return !!r && r.s >= r.of * 0.9; } },
];

export function shelf(me, my) {
  const list = MEDALS.map((m) => ({ ...m, soon: !m.won, got: !!my.medals[m.key] || !!m.won?.(me, my) }));
  earn(list.filter((m) => m.got).map((m) => m.key));
  return list;
}

// ชั้นเหรียญของนักเรียนที่ครูเปิดดู ไม่แตะข้อมูลในเครื่อง · post = ผลสอบหลังเรียน
export const shelfOf = (me, my, post) => MEDALS.map((m) => ({ ...m, soon: !m.won,
  got: !!my.medals[m.key] || (m.key === 'champ' ? !!post && post.s >= post.of * 0.9 : m.key !== 'room' && !!m.won?.(me, my)) }));

// เลเวลขึ้นทุก 100 XP
export const level = (xp) => ({ now: Math.floor(xp / 100) + 1, left: 100 - (xp % 100) });
