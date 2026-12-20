// หน้าฉัน: โปรไฟล์ (profile.js) เลเวล ไฟต่อเนื่อง แดชบอร์ด (board.js) ชั้นเหรียญ ธีม และออกจากระบบ
import { welcome } from '../tour.js';
import { DEMO, stamp } from '../config.js';
import { h } from '../ui.js';
import { mine, streaks } from '../me.js';
import { level, shelf } from '../medals.js';
import { onSoundChange, soundOn, toggleSound } from '../sound.js';
import { flush } from '../sync.js';
import { frequency, summary } from './board.js';
import {metrics} from './metrics.js';
import {L, english} from '../lang.js';
import { profile } from './profile.js';

export function meScreen({ units, me, who, toLogin, clips, repaint }) {
  const my = mine();
  const lv = level(me.xp);
  const fire = streaks(my.days);
  const medals = shelf(me, my);
  const stat = (n, label, cls) => h('div', { class: 'card' }, h('b', { class: `num ${cls ?? ''}` }, n), h('p', {}, label));
  flush();

  return h('div', { class: 'hub me-page' },
    h('header', { class: 'title' }, h('h1', {}, L('ฉัน','Me')), h('p', {}, L(`เลเวล ${lv.now} · ไฟต่อเนื่อง ${fire.now} วัน`, `Level ${lv.now} · ${fire.now}-day streak`))),
    profile(),
    h('section', { class: 'nums', 'aria-label': L('สถิติของฉัน','My stats') },
      stat(me.xp.toLocaleString('en-US'), 'XP'), stat(`Lv.${lv.now}`, L(`อีก ${lv.left} XP ขึ้นเลเวล`,lv.left+' XP to next level')), stat(L(fire.now+' วัน',fire.now+(fire.now===1?' day':' days')), L('ไฟต่อเนื่อง','Streak'), 'streak-value')),
    metrics(me,my.spent,repaint),
    summary(me, units),
    frequency(my.days, my.spent),
    h('section', { class: 'medals' },
      h('header', {}, h('h2', {}, L('ชั้นเหรียญ','Medals')), h('span', { class: 'num' }, `${medals.filter((m) => m.got).length}/${medals.length}`)),
      h('ul', { class: 'card' }, medals.map(medal))),
    sounds(),
    languages(),
    h('button', { type: 'button', class: 'btn2', onclick: () => { location.hash = '#home'; setTimeout(() => welcome(true), 500); } }, L('ดูวิธีใช้แอปอีกครั้ง', 'Show the app tour')),
    who?.exit ?? h('button', { type: 'button', class: 'btn2', onclick: toLogin }, DEMO ? L('ออกจากรุ่นทดลอง','Leave the demo') : L('เข้าสู่ระบบ','Sign in')),
    h('p', { class: 'app-ver' }, stamp(L(false, true))[0], h('span', { class: 'v' }, stamp(L(false, true))[1])));
}

function sounds() {
  const name = h('p', { class: 'mut' });
  const btn = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': L('เสียง','Sound'), onclick: toggleSound }, h('i'));
  const paint = () => { btn.setAttribute('aria-checked', soundOn()); name.textContent = soundOn() ? L('เปิดอยู่','On') : L('ปิดอยู่','Off'); };
  const off = onSoundChange(() => (btn.isConnected ? paint() : off()));
  paint();
  return h('section', { class: 'card setting' }, h('div', {}, h('h2', {}, L('เสียงและเพลง','Sound and music')), name), btn);
}

// เลือกภาษา (ย้ายมาจากแถวบน) · เปลี่ยนแล้วโหลดหน้าใหม่ให้ทุกข้อความเปลี่ยนตาม
function languages() {
  const pick = (en) => { if (en === english) return; try { localStorage.setItem('socdemo.lang', en ? 'en' : 'th'); } catch { /* ใช้ภาษาเดิม */ } location.reload(); };
  const opt = (en, text) => h('button', { type: 'button', 'aria-pressed': String(en === english), onclick: () => pick(en) }, text);
  return h('section', { class: 'card setting' }, h('div', {}, h('h2', {}, L('ภาษา','Language')), h('p', { class: 'mut' }, L('ไทย','English'))),
    h('div', { class: 'lang-pick', role: 'group', 'aria-label': L('ภาษา','Language') }, opt(false, 'ไทย'), opt(true, 'EN')));
}

export const medal = (m) => h('li', { class: m.got ? 'got' : null }, h('button', { type: 'button', onclick: () => closeUp(m) },
  h('img', { src: `assets/medals/${m.key}.svg`, alt: '', width: 200, height: 210 }),
  h('b', {}, m.name), h('span', {}, m.how), m.soon ? h('em', {}, L('เร็ว ๆ นี้','Coming soon')) : h('span', { class: 'sr' }, m.got ? L('ได้แล้ว','Earned') : L('ยังไม่ได้','Not yet earned'))));

function closeUp(m) {
  const box = h('dialog', { class: `close-up${m.got ? ' got' : ''}`, 'aria-label': m.name, onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    h('div', {}, h('div', { class: 'shine' }, h('img', { src: `assets/medals/${m.key}.svg`, alt: '', width: 200, height: 210 })),
      h('h2', {}, m.name), h('p', {}, m.got ? L('ได้เหรียญนี้แล้ว · ','Earned · ')+m.how : m.soon ? L('เหรียญนี้จะเปิดเร็ว ๆ นี้','Available soon') : L('วิธีได้เหรียญ: ','How to earn · ')+m.how),
      h('button', { type: 'button', class: 'btn', onclick: () => box.close() }, L('ปิด','Close'))));
  document.body.append(box);
  box.showModal();
}
