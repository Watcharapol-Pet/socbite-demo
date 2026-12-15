// เส้นทางของหน่วย: เริ่มจากล่างขึ้นบน จรวดอยู่ที่คลิปที่กำลังเรียน
import { h, icon, clock } from '../ui.js';
import { door, why } from '../lock.js';
import { cover } from './lessons.js';

import {L} from '../lang.js';
const ROCKET = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3 2.2 4.6 5.6 4.6 9.4V16H7.4v-4.6C7.4 7.6 9 4.2 12 2z" fill="#b6ff00"/><circle cx="12" cy="9.5" r="2" fill="#16210c"/><path d="M7.4 12.5L4.5 16v2.5l2.9-1.4zM16.6 12.5l2.900 3.5v2.5l-2.900-1.4z" fill="#70931e"/><path d="M10 17h4l-.6 3.2L12 22l-1.4-1.8z" fill="#b6ff00"/></svg>';

export function unitScreen({ unit, me }) {
  const list = me.all.filter((c) => c.unit === unit.id);
  const done = list.filter((c) => c.state === 'done').length;
  const share = Math.round((done / list.length) * 100);
  const here = (c) => c.ep === me.current?.ep;
  const fact = (n, label, cls) => h('div', { class: 'card' }, h('p', {}, h('b', { class: `num ${cls ?? ''}` }, n), label));

  const stops = [
    { kind: 'start', on: true, mark: icon('flag', 18), body: h('div', {}, h('p', {}, L('หน่วยที่ ','Unit ')+unit.id), h('h3', {}, L('จุดเริ่มต้น','Start'))) },
    ...list.map((c) => ({
      kind: `clip ${c.state}${here(c) ? ' here' : ''}`, on: c.state === 'done' || here(c),
      mark: icon(c.needs ? 'lock' : c.state === 'done' ? 'tick' : 'play', here(c) ? 26 : 22), rocket: here(c),
      body: door(c, { class: 'card' }, cover(c.ep, 'tall'), h('div', {},
        h('p', {}, `EP.${c.ep}`, c.seconds > 0 && ` · ${clock(c.seconds)} ${L('นาที','min')}`), h('h3', {}, c.title),
        h('p', { class: 'state' }, c.again ? L('เรียนจบแล้ว กำลังเรียนซ้ำ','Completed · Reviewing') : c.state === 'done' ? L('เรียนจบ','Completed')+` 100% · ${c.xp} XP` : c.state === 'going' ? L(`กำลังเรียน ${c.percent}% · ถึงขั้น${c.stage}`,`${c.percent}% · ${c.stage}`) : c.needs ? why(c) : L('ยังไม่เริ่ม','Not started')))),
    })),
    { kind: 'end', on: done === list.length, mark: icon(unit.mark ?? 'flag', 26), body: h('div', {}, h('p', {}, L('ปลายทาง','Goal')), h('h3', {}, unit.goal), h('p', { class: 'state' }, done === list.length ? L('ถึงแล้ว!','Reached!') : L(`อีก ${list.length - done} คลิปก็ถึง`,`${list.length-done} to go`))) },
  ];
  // เส้นช่วงระหว่างสองจุดเป็นสีเขียวเมื่อไปถึงทั้งสองจุด
  const rows = stops.map((s, i) => {
    const rocket = s.rocket && h('span', { class: 'rocket', 'aria-hidden': 'true' });
    if (rocket) rocket.innerHTML = ROCKET;
    return h('li', { class: `${s.kind}${s.on ? ' on' : ''}${s.on && stops[i + 1]?.on ? ' up' : ''}${s.on && stops[i - 1]?.on ? ' down' : ''}` }, h('span', { class: 'spot' }, rocket, h('i', { 'aria-hidden': 'true' }, s.mark)), s.body);
  });

  return h('div', { class: 'hub road' },
    h('header', { class: 'back' }, h('a', { class: 'icon-btn', href: './#lessons', 'aria-label': L('กลับหน้าบทเรียน','Back to lessons') }, icon('next', 20)), h('div', {}, h('p', {}, L('หน่วยที่ ','Unit ')+unit.id), h('h1', {}, unit.name))),
    h('div', { class: 'facts' },
      h('div', { class: 'card' }, h('span', { class: 'dial', style: `--p:${share}`, 'aria-hidden': 'true' }), h('p', {}, h('b', { class: 'num' }, `${share}%`), `${done}/${list.length} ${L('คลิป','lessons')}`)),
      fact(list.reduce((n, c) => n + c.xp, 0), 'XP', 'grad-text'),
      fact(Math.round(list.reduce((n, c) => n + c.seconds, 0) / 60), L('นาที','min'))),
    h('ol', { class: 'card way', reversed: true }, rows.reverse()));
}
