import {h} from '../ui.js';
import {examState} from '../exam.js';
import {lastRoom,askRoom} from '../room.js';
import {demo,sampleRoom} from './ranking.js';
import {L} from '../lang.js';
import {times,scores} from './board.js';

function block(kind, name, [big, small], note, { bar, at, href } = {}) {
  const inner = [h('img', { src: `assets/stats/${kind}.svg`, alt: '', width: 80, height: 80 }), h('h2', {}, h('span', {}, name.split('|').map((x) => h('span', {}, x)))), h('p', { class: 'big' }, h('b', { class: 'num' }, big), small && h('span', {}, small)),
    bar != null && h('div', { class: `meter${at ? ' goal-at' : ''}`, style: at && `--at:${at}%` }, h('i', { style: `width:${bar}%` })), h('p', {}, note)];
  return h(href ? 'a' : 'div', { class: `card stat ${kind}`, href }, inner);
}
export function metrics(me,spent,repaint){
 const n=me.all.length,exam=examState();
 const grid=h('div',{class:'my-dashboard'});
 const progress=h('section',{class:'stats'},
   block('learn',L('เรียนแล้ว','Completed'),[me.done.length,L('/'+n+' คลิป',' / '+n)],L('ดูบทเรียนทั้งหมด','All lessons'),{bar:100*me.done.length/Math.max(1,n),href:'./#lessons'}),
   block('kept',L('การ์ด|ที่เก็บ','Cards saved'),[me.cards,L('/'+n+' ใบ',' / '+n)],me.cards?L('แตะเพื่อเปิดสมุดการ์ด','View cards'):L('เก็บได้หลังดูคลิปจบ','Save after watching'),{href:'./#cards'}));
 const roomRow=h('section',{class:'stats room-pair'});
 grid.append(progress,times(me,spent),scores(exam),roomRow);
 if(demo())grid.append(h('small',{class:'demo-label'},L('อันดับและเป้าหมายห้องเป็นข้อมูลตัวอย่าง','Sample rank and class goal')));
 function paint(room){
  const r=room?.rank,g=room?.goal,need=g?g.target-g.percent:0;
  roomRow.replaceChildren(
   block('rank',L('อันดับ|ในห้อง','Class rank'),r?.xp?['#'+r.now,L('/'+r.of+' คน',' / '+r.of)]:['–'],
   !r?L('ยังไม่แสดงอันดับ','Unavailable'):!r.xp?L('เก็บ XP แรกเพื่อขึ้นอันดับ','Earn your first XP'):r.next?L('อีก '+r.next.xp+' XP ถึง #'+r.next.rank,r.next.xp+' XP to #'+r.next.rank):r.now===1?L('นำอยู่ เก่งมาก','In the lead'):L('ดูอันดับในห้อง','View rankings'),{href:'./#rank'}),
   block('aim',L('เป้าหมาย|ห้อง','Class goal'),[g?g.percent+'%':'–'],!g?L('รอข้อมูล','Awaiting data'):need>0?L('อีก '+need+'% ได้เหรียญห้อง',need+'% to class medal'):L('ได้เหรียญห้องแล้ว','Class medal earned'),{bar:g?.percent,at:g?.target,href:'./#rank?rooms'}));
 }
 paint(demo()?sampleRoom:lastRoom());
 if(!demo())askRoom(n).then(room=>{if(!room||!grid.isConnected)return;if(JSON.stringify(examState())!==JSON.stringify(exam))repaint();else paint(room)});
 return grid
}
