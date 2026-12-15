// ตัวช่วยที่ควิซทุกแบบใช้ร่วมกัน
import { icon } from '../ui.js';

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const shake = (el) => {
  el.classList.add('shake');
  el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true });
};

export const mark = (btn, cls) => { btn.classList.add(cls); btn.append(icon(cls === 'ok' ? 'check' : 'cross', 22)); };
