// ผลแบบทดสอบ: ก่อนเรียนเห็นคะแนนรวม หลังเรียนเห็นเทียบก่อน–หลังและรายหน่วย (เฉลยรายข้ออยู่ที่ key.js ดูได้หลังสอบหลังเรียน เพราะใช้ข้อสอบชุดเดิม)
import { h, icon } from '../ui.js';
import { NAME } from '../exam.js';

const percent = ([s, of]) => (of ? Math.round((s / of) * 100) : 0);
const bar = (cls, label, [s, of]) => h('div', { class: `row ${cls}` }, h('span', {}, label), h('div', { class: 'meter' }, h('i', { style: `width:${percent([s, of])}%` })), h('b', { class: 'num' }, `${s}/${of}`));
const big = (r) => h('p', { class: 'big', style: `--p:${percent([r.s, r.of])}%` }, h('b', { class: 'num' }, r.s), h('span', { class: 'num' }, ` /${r.of}`));

export function scoreCard(exam, kind, units) {
  const pre = exam.pre.done;
  const post = exam.post.done;
  if (kind === 'pre') {
    return h('section', { class: 'card score' }, h('h1', {}, NAME.pre), big(pre),
      h('p', {}, 'นี่คือจุดเริ่มต้นของเธอ เรียนครบแล้วจะได้เทียบกับคะแนนหลังเรียน'),
      !post && h('p', { class: 'later' }, icon('lock', 18), 'เฉลยรายข้อเปิดให้ดูหลังทำแบบทดสอบหลังเรียน'));
  }
  const up = pre && post.of === pre.of ? post.s - pre.s : null;
  const rows = units.filter((u) => post.units[u.id]).map((u) => ({ ...u, now: post.units[u.id], was: pre?.units[u.id] }));
  const weak = [...rows].sort((a, b) => percent(a.now) - percent(b.now))[0];
  return h('section', { class: 'card score' }, h('h1', {}, NAME.post), big(post),
    up > 0 && h('p', { class: 'up' }, 'เพิ่มขึ้นจากก่อนเรียน ', h('b', { class: 'num' }, up), ' คะแนน'),
    up != null && up <= 0 && h('p', {}, `${up ? 'คะแนนรอบนี้น้อยกว่าก่อนเรียน' : 'คะแนนเท่ากับก่อนเรียน'} ลองทบทวนการ์ดแล้วคุยกับครูได้`),
    h('div', { class: 'pairs' }, pre && bar('was', 'ก่อนเรียน', [pre.s, pre.of]), bar('now', 'หลังเรียน', [post.s, post.of])),
    exam.key ? h('a', { class: 'btn', href: '?exam=key' }, 'ดูเฉลยทีละข้อ') : h('p', { class: 'later' }, icon('lock', 18), 'ครูยังไม่เปิดเฉลยรายข้อ'),
    h('h2', {}, 'แต่ละหน่วย'),
    h('ul', { class: 'pairs' }, rows.map((u) => h('li', {}, h('h3', {}, `${u.id} ${u.name}`), u.was && bar('was', 'ก่อน', u.was), bar('now', 'หลัง', u.now)))),
    weak && percent(weak.now) < 80 && h('p', {}, 'ทบทวนเพิ่มได้ที่ ', h('a', { href: `./#unit-${weak.id}` }, `หน่วย ${weak.id} ${weak.name}`)));
}
