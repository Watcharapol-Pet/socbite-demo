// ตัวช่วยที่ควิซทุกแบบใช้ร่วมกัน
import { h, icon } from '../ui.js';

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

// เขียนเหตุผลหนึ่งประโยคก่อนเปิดผล (แผน V2.2 หน่วย 5) ไม่มีถูกผิด เก็บคำตอบที่ส่ง แล้วให้เทียบกับแนวคำตอบ
// spec = { prompt, starter?, sample } · api.write(text) บันทึก · go() ไปต่อ
export function writeThen(where, spec, api, go) {
  if (!spec) return go();
  const box = h('textarea', { rows: 3, maxlength: 300, 'aria-label': spec.prompt, placeholder: 'พิมพ์เหตุผลสั้น ๆ หนึ่งประโยค' });
  box.value = spec.starter ? `${spec.starter} ` : '';
  const tip = h('p', { class: 'mut', 'aria-live': 'polite' }, 'เขียนก่อน แล้วจึงดูแนวคำตอบ');
  const send = h('button', { type: 'button', class: 'btn' }, 'ส่งเหตุผล');
  const part = h('div', { class: 'write card' }, h('p', { class: 'lbl' }, 'เขียนเหตุผล'), h('h2', {}, spec.prompt), box, tip, send);
  send.onclick = () => {
    const text = box.value.trim();
    if (text.replace(spec.starter ?? '', '').trim().length < 6) { tip.textContent = 'เขียนเพิ่มอีกนิด บอกว่าเงินหรือต้นทุนเปลี่ยนอย่างไร'; box.focus(); return; }
    api.write(text);
    const next = h('button', { type: 'button', class: 'btn' }, 'ไปต่อ');
    next.onclick = () => { next.remove(); go(); };
    part.replaceChildren(h('p', { class: 'lbl' }, 'เหตุผลของคุณ'), h('p', { class: 'mine' }, text),
      h('p', { class: 'lbl' }, 'แนวคำตอบ'), h('p', {}, spec.sample), next);
    next.focus({ preventScroll: true });
    part.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  where.append(part);
  part.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return null;
}
