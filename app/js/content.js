// อ่านเนื้อหาจากโฟลเดอร์ content/ (แก้เนื้อหาได้โดยไม่ต้องแก้โค้ด)
import {L} from './lang.js';
const titles=['Functions of Money','Financial Institutions and Banks','Money Supply','How Do We Measure Economic Growth?','Inflation and Deflation','Unemployment','Monetary Policy','The Policy Interest Rate','Bonds and Reserve Requirements','Fiscal Policy','Taxes','The National Budget','Public Debt and Treasury Balances','Fighting Deflation','Fighting Inflation'];
const unitsEN=['Money and Financial Institutions','Economic Indicators and Problems','Monetary Policy','Fiscal Policy','Solving Economic Problems'];
const goalsEN=['Understand money','Read economic indicators','Monetary Policy Committee member','Finance Minister','Economic problem solver'];
const titleOf=v=>L(v.title,titles[Number(v.ep)-1]||v.title);
const BASE = new URL('../../content/', import.meta.url);

async function get(path) {
  const res = await fetch(new URL(path, BASE));
  if (!res.ok) throw new Error(`เปิดไฟล์ ${path} ไม่ได้ (${res.status})`);
  return res;
}

// กันคำไทยถูกตัดกลางคำตอนขึ้นบรรทัดใหม่ (ใส่ตัวเชื่อมที่มองไม่เห็น และให้ตัวเลขติดกับหน่วย)
const WHOLE = ['ล้าน|บาท', 'งบ|ประมาณ', 'เบ|เก|อรี', 'เครื่อง|มือ', 'ขาด|ดุล', 'เกิน|ดุล', 'เข้ม|งวด', 'ต่อ|คน', 'ว่าง|งาน', 'แรง|งาน', 'เฉพาะ|กิจ', 'หรือ|ไม่'];
const tidy = (text) => WHOLE.reduce((t, w) => t.replaceAll(w.replaceAll('|', ''), w.replaceAll('|', '\u2060')), text)
  .replace(/(\d) (ล้าน|บาท)/g, '$1\u00A0$2');

function parseCsv(text) {
  const [head, ...rows] = text.replace(/^﻿/, '').trim().split(/\r?\n/).map((l) => l.split(','));
  return rows.map((r) => Object.fromEntries(head.map((k, i) => [k.trim(), (r[i] ?? '').trim()])));
}

// รวมข้อมูลคลิปจาก videos.csv กับบทเรียนจาก lessons/epXX.json
export async function loadLesson(ep) {
  const [videos, lesson, indicators] = await Promise.all([
    get('videos.csv').then((r) => r.text()).then(parseCsv),
    get(`lessons/ep${ep}.json`).then((r) => r.text()).then((t) => JSON.parse(tidy(t))),
    get('indicators.json').then((r) => r.json()),
  ]);
  const row = videos.find((v) => v.ep === ep);
  if (!row) throw new Error(`ไม่พบ EP.${ep} ใน videos.csv`);
  // คลิปถัดไปที่ทำไฟล์บทเรียนแล้ว (ถ้ายังไม่มี ปุ่มไปคลิปต่อไปจะไม่ขึ้น)
  const after = videos[videos.indexOf(row) + 1];
  const ready = after && await fetch(new URL(`lessons/ep${after.ep}.json`, BASE), { method: 'HEAD' }).then((r) => r.ok, () => false);
  return {
    ...lesson,
    nextEp: ready ? { ep: after.ep, title: titleOf(after) } : null,
    unit: row.unit,
    title: titleOf(row),
    indicator: { code: lesson.indicator, text: indicators[lesson.indicator] ?? '' },
    // ระบุ "source" ในไฟล์บทเรียนเพื่อเปลี่ยนแหล่งคลิปได้ เช่น { "type": "mp4", "url": "..." }
    source: lesson.source ?? { type: 'youtube', id: row.youtube_id },
    covers: { tall: `assets/covers/ep${ep}-tall.webp`, wide: `assets/covers/ep${ep}-wide.webp` },
  };
}

// รายชื่อหน่วยและคลิปทั้งหมดสำหรับหน้าแรกและหน้าบทเรียน
export async function loadCatalog() {
  const [videos, info] = await Promise.all([get('videos.csv').then((r) => r.text()).then(parseCsv), get('units.json').then((r) => r.text()).then((t) => JSON.parse(tidy(t)))]);
  const clips = videos.map((v) => ({ ep: v.ep, unit: v.unit, title: titleOf(v), seconds: Number(v.seconds) || 0 }));
  return { ...info, clips, course:L(info.course,{subject:'Economics',title:'Monetary and Fiscal Policy'}),units:info.units.map(u=>({...u,name:L(u.name,unitsEN[u.id-1]||u.name),goal:L(u.goal,goalsEN[u.id-1]||u.goal)})) };
}

export const loadWelcome = () => get('welcome.json').then((r) => r.json()).catch(() => ({}));
export const loadBanners = () => get('banners.json').then((r) => r.text()).then((t) => JSON.parse(tidy(t)).banners);

export const stopCount = (lesson) => lesson.stops.length;

// จำนวนข้อที่มีถูกผิด (ไม่นับข้อทำนายและข้อเขียนตอบ)
export const scoredCount = ({ stops, quiz }) =>
  stops.reduce((n, s) => n + (s.type === 'check' ? s.questions.length : 0), 0) + quiz.length;

export function maxXp({ stops, quiz, xp }) {
  const inClip = stops.reduce((n, s) => n + s.questions.length * (s.type === 'check' ? xp.firstTry : xp.predict), 0);
  return inClip + quiz.length * xp.firstTry;
}
