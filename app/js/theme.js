import { icon } from './ui.js';

const KEY = 'socdemo.theme';
const root = document.documentElement;

let button = null;
let watcher = () => {};

export const isDark = () => root.dataset.theme === 'dark';
// หน้าจอที่แสดงชื่อโหมดอยู่ (มีได้หน้าเดียว)
export function onTheme(fn) { watcher = fn; fn(); }

function apply(theme) {
  const btn = button;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0E1117' : '#F7F8FA';
  btn.replaceChildren(icon(theme === 'dark' ? 'sun' : 'moon'));
  btn.setAttribute('aria-label', theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด');
}

export function flipTheme() {
  const next = isDark() ? 'light' : 'dark';
  try { localStorage.setItem(KEY, next); } catch { /* เครื่องไม่ให้เก็บค่า ก็ใช้ได้เฉพาะรอบนี้ */ }
  apply(next);
  watcher();
}

export function initTheme(btn) {
  button = btn;
  apply(root.dataset.theme);
  btn.addEventListener('click', flipTheme);
}
