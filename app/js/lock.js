// เรียนตามลำดับ: คลิปถัดไปเปิดเมื่อจบคลิปก่อนหน้า (ประเมินตัวเองและรับเหรียญแล้ว)
import { h, icon } from './ui.js';
import { mustPre } from './exam.js';
import { isTrial } from './teacher.js';

import {L} from './lang.js';
const KEY = 'socdemo.open';
// ครูทดลองในเครื่องเปิดทุกคลิปได้จากแถบครู
export const allOpen = () => { try { return isTrial && localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setOpen = (yes) => { try { if (yes) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* ใช้ค่าเดิม */ } };

// เติม needs = คลิปที่ต้องเรียนให้จบก่อน หรือ 'pre' = ต้องสอบก่อนเรียนก่อน (null = เข้าได้) คลิปที่เคยเริ่มแล้วไม่ถูกล็อก
export function withLocks(clips) {
  const pre = mustPre();
  return clips.map((c, i) => ({ ...c, needs: c.state !== 'new' || allOpen() ? null : pre ? 'pre' : i > 0 && clips[i - 1].state !== 'done' ? clips[i - 1].ep : null }));
}
export const why = (c) => L(c.needs === 'pre' ? 'ทำแบบทดสอบก่อนเรียนก่อน' : `เรียน EP.${c.needs} ให้จบก่อน`,c.needs==='pre'?'Take the pre-test first':`Complete EP.${c.needs} first`);

// ลิงก์เข้าคลิป ถ้ายังล็อกเป็นกล่องที่กดไม่ได้
export const door = (c, props, ...children) => (c.needs
  ? h('span', { ...props, class: `${props.class ?? ''} locked`.trim(), role: 'link', tabindex: '0', 'aria-disabled': 'true', 'aria-label': `EP.${c.ep} ${c.title} ${L('ยังล็อกอยู่','Locked')} ${why(c)}` }, children)
  : h('a', { href: `?ep=${c.ep}`, ...props }, children));
export const padlock = (size = 22) => h('span', { class: 'padlock', 'aria-hidden': 'true' }, icon('lock', size));
