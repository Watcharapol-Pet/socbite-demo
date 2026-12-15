import {L} from '../lang.js';
import { h, icon, clock } from '../ui.js';
import { account } from '../account.js';
import { carousel } from '../banners.js';
import { examState } from '../exam.js';
import { door, padlock, why } from '../lock.js';

import { askRoom } from '../room.js';
import { cover } from './lessons.js';
import { testsMenu } from './tests.js';

export function homeScreen({ clips, me, who, repaint }) {
  const { missions } = me;
  const focus = me.current ?? me.review ?? me.all[0];
  const ready = missions.filter((m) => m.done).length;

  const shows = carousel(h('section', { class: 'banners shows', 'aria-label': L('บทเรียน','Lessons') }), me.all.map((c) => show(c, c === me.current)), { start: me.all.indexOf(focus), name: L('คลิป','Lesson') });

  const ticket = h('section', { class:'daily card'+(ready===missions.length?' complete':'') },
    h('header',{}, h('h2',{}, h('span',{class:'clap','aria-hidden':'true'},icon('play',14)), L('ภารกิจวันนี้','Daily missions')),
      h('small',{},ready===missions.length?L('ครบทุกภารกิจแล้ว','All done'):L('เริ่มใหม่ทุกวัน','Resets daily'))),
    h('div',{class:'paperPass'},
      h('ul',{},missions.map((m,i)=>{
        const type=['play','pencil',m.text.includes('การ์ด')?'cards':'trophy'][i];
        const label=i===0?L('ดูคลิปและตอบจนจบ','Watch and answer'):L(m.text.replace('ทบทวนการ์ดสรุป','ทบทวนการ์ด'),i===1?'Practice quiz':m.text.includes('การ์ด')?'Review a card':'Earn a medal');
        const href=!m.done && m.go;
        return h('li',{},h(href?'a':'div',{href:href||null,'aria-label':label+(m.done?L(' ทำแล้ว',' completed'):m.count?' '+m.count:'')},
          h('span',{class:'mi '+type},icon(type,17)),h('span',{},label),
          !m.done && m.count && h('b',{class:'num'},m.count),
          h('i',{class:m.done?'checked':''},m.done&&icon('tick',14))));
      })),
      h('aside',{},h('strong',{class:'num progressRing',style:`--portion:${100*ready/missions.length}%`,role:'img','aria-label':L(`สำเร็จ ${ready} จาก ${missions.length} ภารกิจ`,`${ready} of ${missions.length} missions complete`)},
        h('span',{},`${ready}/${missions.length}`)),h('div',{class:'barcode','aria-hidden':'true'}))));
  const tests=testsMenu(clips, me);
  const root=h('div',{class:'hub home'},tests,shows,ticket);
  if(who?.el){const status=who.el.querySelector('.save');if(status)root.append(status)}
  if(account()){
    const before=JSON.stringify(examState());
    askRoom(clips.length).then(room=>{
      if(root.isConnected && room && JSON.stringify(examState())!==before) repaint();
    });
  }
  return root;
}

// ป้ายบทเรียนหนึ่งคลิป มีแถบความคืบหน้าข้างล่าง
function show(c, now) {
  const kick = c.needs ? L('ยังล็อกอยู่','Locked') : c.again ? L('เรียนซ้ำต่อ','Review') : c.state === 'done' ? L('เรียนจบแล้ว','Completed') : c.state === 'going' ? L('เรียนต่อ','Continue') : now && c.ep !== '01' ? L('คลิปต่อไป','Next lesson') : L('เริ่มเรียน','Start');
  const img = cover(c.ep, 'wide', false);
  img.loading = now ? 'eager' : 'lazy';
  img.draggable = false;
  return h('li', {}, door(c, { class: 'card hero', draggable: 'false' },
    h('div', { class: 'shot' }, img, c.needs && padlock(30), h('span', { class: `kick${c.state === 'done' && !c.again ? ' ok' : ''}` }, kick)),
    h('div', { class: 'bar' },
      h('div', {},
        h('p', {}, `${L('หน่วย','Unit')} ${c.unit} · EP.${c.ep}`, c.seconds > 0 && ` · ${clock(c.seconds)} ${L('นาที','min')}`),
        h('h2', {}, c.title),
        h('div', { class: 'grow' }, h('div', { class: 'meter' }, h('i', { style: `width:${c.percent}%` })), h('b', { class: 'num' }, `${c.percent}%`)),
        h('small', {}, c.needs ? L(why(c),c.needs==='pre'?'Take the pre-test first':'Complete EP.'+c.needs+' first') : c.state === 'going' ? L(`ถึงขั้น${c.stage}`,'In progress') : c.state === 'done' ? `${c.xp} XP · ${L('แตะเพื่อดูอีกครั้ง','Tap to replay')}` : L('ยังไม่เริ่ม','Not started'))),
      h('span', { class: 'go', 'aria-hidden': 'true' }, icon(c.needs ? 'lock' : 'play', 24)))));
}

// ปกคลิปหนึ่งใบในหน้าบทเรียน
export function tile(c, current) {
  const word = c.state === 'done' ? L(' เรียนจบแล้ว',' Completed') : c.state === 'going' ? L(' กำลังเรียน',' In progress') : '';
  return h('li', { class: c.ep === current?.ep ? 'here' : null }, door(c, { 'aria-label': c.needs ? null : `EP.${c.ep} ${c.title}${word}` },
    cover(c.ep, 'tall'), c.needs && padlock(), c.state === 'done' && h('span', { class: 'seal', 'aria-hidden': 'true' }, icon('tick', 15)),
    h('b',{class:'posterTitle'},c.title), h('small', {class:'epState'}, `EP.${c.ep} · `, c.needs?L('ล็อกอยู่','Locked'):c.again?L('เรียนซ้ำต่อ','Review'):c.state==='done'?L('เรียนจบแล้ว','Completed'):c.state==='going'?L('เรียนต่อ','Continue'):c.ep===current?.ep?L('เริ่มเรียน','Start'):L('พร้อมเรียน','Ready'))));
}
