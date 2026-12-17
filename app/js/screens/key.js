// เฉลยแบบทดสอบรายข้อ (?exam=key): ข้อไหนถูก ข้อไหนผิด เพราะอะไร · ดูได้หลังส่งแบบทดสอบหลังเรียน
import { h, icon, scene, waiting } from '../ui.js';
import { answerKey, prepare } from '../exam.js';

const SORRY = { offline: 'ติดต่อชีตของครูไม่ได้ ลองเช็กอินเทอร์เน็ตแล้วกดอีกครั้ง', key_closed: 'ดูเฉลยได้หลังส่งแบบทดสอบหลังเรียน และครูเปิดให้ดูแล้ว', login_again: 'เข้าสู่ระบบใหม่ที่หน้าแรกก่อน แล้วกลับมาดูเฉลย' };

export async function keyScreen({ clips, view }) {
  const note = (title, text, ...more) => view.replaceChildren(h('div', { class: 'exam-note' }, h('h1', {}, title), h('p', { role: 'status' }, text), more, h('a', { class: 'btn2', href: './' }, 'กลับหน้าแรก')));
  view.replaceChildren(waiting('กำลังเปิดเฉลย…'));
  await prepare();
  const res = await answerKey();
  if (!res.ok) {
    return note('เฉลยแบบทดสอบ', SORRY[res.error] ?? 'เปิดเฉลยไม่สำเร็จ ลองกดอีกครั้ง',
      !['key_closed', 'login_again'].includes(res.error) && h('button', { type: 'button', class: 'btn', onclick: () => keyScreen({ clips, view }) }, 'ลองอีกครั้ง'));
  }
  const items = res.items;
  const miss = items.filter((b) => b.mine !== b.key).length;

  const one = (b, i) => {
    const right = b.mine === b.key;
    const clip = clips.find((c) => Number(c.ep) === parseInt(b.clip, 10));
    const mark = (k) => {
      if (k === b.key) return ['ok', 'check', right ? 'เธอตอบข้อนี้ ถูกต้อง' : 'คำตอบที่ถูก'];
      return k === b.mine ? ['no', 'cross', 'เธอตอบข้อนี้'] : [null];
    };
    return h('li', {}, h('article', { class: 'card', 'data-ok': right },
      h('header', {}, h('h2', {}, `ข้อ ${i + 1}`),
        h('span', { class: right ? 'verdict-chip' : 'verdict-chip no' }, icon(right ? 'check' : 'cross', 16), right ? 'ถูก' : b.mine < 0 ? 'ไม่ได้ตอบ' : 'ผิด'),
        b.was != null && (b.was === b.key) !== right && h('small', {}, right ? 'ก่อนเรียนผิด ตอนนี้ถูกแล้ว' : 'ก่อนเรียนตอบถูก')),
      h('p', { class: 'q' }, b.q),
      h('ul', { class: 'all' }, b.a.map((text, k) => { const [cls, pic, say] = mark(k); return h('li', { class: cls }, h('i', { 'aria-hidden': 'true' }, pic && icon(pic, 18)), h('span', {}, text), say && h('b', {}, say)); })),
      b.why && h('div', { class: 'because' }, h('img', { src: scene('kruf'), alt: '', width: 46, height: 46 }), h('div', {}, h('h3', {}, 'เพราะอะไร'), h('p', {}, b.why))),
      clip && h('a', { class: 'again', href: `?ep=${clip.ep}` }, `ทบทวน EP.${clip.ep} ${clip.title}`)));
  };
  const list = h('ol', {}, items.map(one));
  const cards = [...list.querySelectorAll('article')];
  const pick = (wrong) => {
    cards.forEach((c, i) => { c.parentNode.hidden = wrong && items[i].mine === items[i].key; });
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', (i === 1) === wrong));
  };
  const tabs = h('div', { class: 'pickers' }, h('button', { type: 'button', onclick: () => pick(false) }, `ทุกข้อ ${items.length}`), h('button', { type: 'button', onclick: () => pick(true) }, `ข้อที่ผิด ${miss}`));
  const map = h('ol', { class: 'map', 'aria-label': 'ไปที่ข้อ' }, items.map((b, i) => h('li', {}, h('button', {
    type: 'button', class: b.mine === b.key ? 'ok' : 'no', 'aria-label': `ข้อ ${i + 1} ${b.mine === b.key ? 'ถูก' : 'ผิด'}`,
    onclick: () => { if (cards[i].parentNode.hidden) pick(false); cards[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  }, i + 1))));
  view.replaceChildren(h('div', { class: 'key' },
    h('header', {}, h('h1', {}, 'เฉลยทีละข้อ'), h('p', {}, `ถูก ${items.length - miss} ข้อ · ผิดหรือไม่ได้ตอบ ${miss} ข้อ`)), map, miss > 0 && tabs, list));
  pick(miss > 0);
  scrollTo(0, 0);
  return null;
}
