import {L} from './lang.js';
// กระดิ่งแจ้งเตือนมุมขวาบน: ประกาศจากครู เปิดสอบ เหรียญใหม่ เลเวล อันดับเปลี่ยน ไฟใกล้ดับ · เก็บในเครื่อง
import { h, icon } from './ui.js';
import { canPost, examState, mustPre } from './exam.js';
import { level, shelf } from './medals.js';
import { dayOf, mine, streaks } from './me.js';
import { lastRoom } from './room.js';
import { read, write } from './store.js';

const KEEP = 30;
const DAY = 864e5;
const ago = new Intl.RelativeTimeFormat(L('th','en'), { numeric: 'auto' });
const DATE = new Intl.DateTimeFormat(L('th-TH','en-GB'), { day: 'numeric', month: 'short' });

function since(at) {
  const m = Math.floor((Date.now() - at) / 6e4);
  if (m < 1) return L('เมื่อสักครู่','Just now');
  return m < 60 ? ago.format(-m, 'minute') : m < 1440 ? ago.format(-Math.floor(m / 60), 'hour') : m < 10080 ? ago.format(-Math.floor(m / 1440), 'day') : DATE.format(at);
}

// ดูว่ามีอะไรเปลี่ยนจากครั้งก่อน · done = เรื่องที่แจ้งไปแล้ว จะได้ไม่แจ้งซ้ำ
export function collect(me) {
  const old = read('notices', true);
  const b = { list: [], done: [], ...old };
  const today = dayOf(Date.now());
  const add = (id, mark, title, text, href) => {
    if (b.done.includes(id)) return;
    b.done.push(id);
    b.list.unshift({ id, mark, title, text, href, at: Date.now(), read: false });
  };
  // เรื่องที่ผ่านไปแล้วเอาออกจากรายการ เหลือเฉพาะ keep
  const stale = (start, keep) => { b.list = b.list.filter((n) => !n.id.startsWith(start) || n.id === keep); };

  const medals = shelf(me, mine()).filter((m) => m.got);
  const my = mine();
  for (const m of medals) {
    if (!old && my.medals[m.key] !== today) b.done.push(`medal-${m.key}`);   // เปิดใช้ครั้งแรก ไม่แจ้งของเก่า
    add(`medal-${m.key}`, `medals/${m.key}`, `ได้เหรียญ ${m.name}`, m.how, './#me');
  }
  const now = level(me.xp).now;
  if (b.level && now > b.level) add(`level-${now}`, 'trophy', `ขึ้นเลเวล ${now} แล้ว`, 'เก็บ XP ต่อไปเรื่อย ๆ นะ', './#me');
  b.level = Math.max(now, b.level ?? 0);

  const rank = lastRoom()?.rank;
  if (rank?.xp) {
    if (b.rank && rank.now !== b.rank) {
      stale('rank-');
      add(`rank-${Date.now()}`, 'trophy', rank.now < b.rank ? `ขึ้นมาอันดับ ${rank.now} ของห้อง` : `อันดับเปลี่ยนเป็นที่ ${rank.now} ของห้อง`,
        rank.next ? `อีก ${rank.next.xp} XP ถึงอันดับ ${rank.next.rank}` : 'ตอนนี้นำอยู่', './#home');
    }
    b.rank = rank.now;
  }

  const exam = examState();
  if (mustPre()) add('exam-pre', 'pencil', L('แบบทดสอบก่อนเรียนเปิดแล้ว','Pre-test open'), L('ทำก่อนเริ่มคลิปแรก','Complete before your first lesson'), '?exam=pre'); else stale('exam-pre');
  if (canPost(me.done.length === me.all.length)) add('exam-post', 'pencil', L('แบบทดสอบหลังเรียนเปิดแล้ว','Post-test open'), L('มาดูว่าเก่งขึ้นแค่ไหน','Check your progress'), '?exam=post'); else stale('exam-post');
  if (exam?.post.done && exam.key) add('exam-key', 'eye', L('ดูเฉลยแบบทดสอบได้แล้ว','Answers available'), L('ดูว่าข้อไหนผิด เพราะอะไร','Review the explanations'), '?exam=key');

  const fire = streaks(my.days);
  stale('fire-', fire.today ? '' : `fire-${today}`);
  if (fire.now >= 2 && !fire.today) add(`fire-${today}`, 'fire', `วันนี้ยังไม่ได้เรียน ไฟ ${fire.now} วันจะดับ`, 'ทำควิซสักข้อก็ต่อไฟได้', './#lessons');

  const news = read('news', true)?.text;
  stale('news-', `news-${news}`);
  if (news) add(`news-${news}`, 'megaphone', L('ประกาศจากครู','Teacher announcement'), news, null);

  b.list = b.list.filter((n) => Date.now() - n.at < 60 * DAY).slice(0, KEEP);
  b.done = [...new Set(b.done)].slice(-120);
  if (JSON.stringify(b) !== JSON.stringify(old)) write('notices', b, true);
  return b.list;
}

export function paintBell(btn, list) {
  const n = list.filter((x) => !x.read).length;
  btn.hidden = false;
  btn.classList.toggle('has', n > 0);   // มีเรื่องใหม่ = มีแสง
  btn.replaceChildren(icon('bell', 22), n ? h('b', { class: 'num' }, n > 9 ? '9+' : n) : '');
  btn.setAttribute('aria-label', n ? L(`แจ้งเตือนใหม่ ${n} เรื่อง`,n+" new notifications") : L('แจ้งเตือน','Notifications'));
}

export function openBell(btn) {
  const b = read('notices', true) ?? { list: [] };
  const row = (n) => h('li', { class: n.read ? null : 'new' }, h(n.href ? 'a' : 'div', { href: n.href, onclick: n.href ? () => box.close() : null },
    n.mark.includes('/') ? h('img', { src: `assets/${n.mark}.svg`, alt: '', width: 46, height: 48 }) : h('i', { 'aria-hidden': 'true' }, icon(n.mark, 24)),
    h('div', {}, h('h3', {}, n.title), n.text && h('p', {}, n.text), h('small', {}, since(n.at)))));
  const box = h('dialog', { class: 'notices', 'aria-label': L('แจ้งเตือน','Notifications'), onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    h('div', {}, h('header', {}, h('h2', {}, L('แจ้งเตือน','Notifications')), h('button', { type: 'button', class: 'plain', onclick: () => box.close() }, L('ปิด','Close'))),
      b.list.length ? h('ul', {}, b.list.map(row)) : h('p', { class: 'none' }, L('ยังไม่มีเรื่องใหม่ ถ้าได้เหรียญ อันดับเปลี่ยน หรือครูประกาศ จะขึ้นตรงนี้','Medals, ranking changes and teacher announcements will appear here.'))));
  document.body.append(box);
  box.showModal();
  b.list = b.list.map((n) => ({ ...n, read: true }));
  if (b.done) write('notices', b, true);
  paintBell(btn, b.list);
}
