import {h} from '../ui.js';
import {L} from '../lang.js';
import {account} from '../account.js';
import {guest} from '../teacher.js';
import {askRoom,lastRoom} from '../room.js';
import {mine} from '../me.js';
import {face} from '../who.js';
import {confetti} from '../confetti.js';
import {play} from '../sound.js';
export const demo=()=>guest&&!account();
export const sampleRoom={rank:{now:7,of:10,xp:280},goal:{percent:62,target:80}};
export function ranked(rows){
 const sorted=[...rows].sort((a,b)=>b.xp-a.xp);
 return sorted.map(r=>({...r,rank:sorted.findIndex(x=>x.xp===r.xp)+1}))
}
function sample(){
 const people=L(['มายด์','ต้น','ฟ้า','บอส','แพรว','เจได','ภูมิ','น้ำ','ปอนด์','ใบเตย'],['Mind','Ton','Fah','Boss','Praew','Jedi','Phum','Nam','Pond','Baitoey']).map((name,i)=>({name,xp:[640,610,455,410,360,315,280,240,210,190][i],done:[15,15,12,15,9,8,3,6,5,5][i],self:i===6}));
 const grade=[],rooms=[32,0,-38,-73,-107].map((offset,i)=>{
  const name=L('ม.5/','M.5/')+(i+1);
  const group=people.map((p,j)=>({...p,name:i===1?p.name:L('ผู้เรียน ','Learner ')+(j+1),room:name,self:i===1&&p.self,xp:p.xp+offset}));
  grade.push(...group);
  return {name,xp:group.reduce((s,p)=>s+p.xp,0)/group.length,self:i===1};
 });
 return {grade:ranked(grade),people:ranked(people),rooms:ranked(rooms)}
}
export async function rankingScreen({clips}){
 // เคยเปิดแล้ว แสดงอันดับล่าสุดที่จำไว้ก่อน แล้วปรับเมื่อชีตตอบ
 const test=demo(),old=test?null:lastRoom();
 let room=test?sampleRoom:old?.leaderboard||old&&!old.rank?old:await askRoom(clips.length),tab=0;
 let data=test?sample():room?.leaderboard;
 const bar=h('div',{class:'rank-toggle'}),body=h('div',{class:'rank-list'});
 const sub=h('p');
 const root=h('div',{class:'hub ranks'},h('header',{class:'title'},h('h1',{},L('อันดับ','Rankings')),sub),
 test&&h('p',{class:'demo-label'},L('ข้อมูลตัวอย่างจากต้นแบบ • ไม่ใช่ผลการเรียนจริง','Sample data from the prototype')),bar,body);
 const roomName=test?L('ม.5/2','M.5/2'):L(account()?.profile.room||'',(account()?.profile.room||'').replace('ม.','M.'));
 // บรรทัดที่สองของหัวหน้าจอ: ห้อง · อันดับของเรา (ครูปิดอันดับรายคน = ดูอันดับห้อง)
 sub.textContent=room?.rank?.now?(roomName?roomName+' · ':'')+L('ฉันอยู่อันดับที่ ','My rank #')+room.rank.now:room?(roomName?roomName+' · ':'')+L('ดูอันดับห้อง','Class rankings'):L('อันดับห้องเรียน','Class rankings');
 const labels=[L('ในห้อง','My class'),L('ทั้งระดับชั้น','My grade'),L('ระหว่างห้อง','Classes')];
 function select(i){
  tab=i;
  Array.from(bar.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  const classes=i===2,rows=classes?data?.rooms:room?.rank?(i===1?data?.grade:data?.people):null;
  if(!rows?.length){
   body.replaceChildren(h('p',{class:'card'},!classes&&room&&!room.rank?L('ครูปิดการแสดงอันดับรายบุคคล','Individual ranks are hidden'):L('ยังไม่มีข้อมูลอันดับ','No rankings available')));return
  }
  // แถวของเราขึ้นชื่อกับรูปของเราเอง เพื่อนยังเป็นชื่อแทน (ชีตส่งมาแค่ชื่อแทน เพื่อนจึงไม่เห็นชื่อเรา)
  const own=!test&&!classes&&{...mine().edit,name:account()?.profile.name||'',last:account()?.profile.last||''};
  // แถวของเรา: ชื่อ-นามสกุลเป็นหลัก ชื่อเล่นตัวเล็กใต้ชื่อ · แยกเป็นก้อน ชื่อยาวจึงตัดบรรทัดระหว่างชื่อกับนามสกุล
  const long=own?Math.max(...[own.name,own.last].map(t=>t.replace(/[ัิ-ฺ็-๎]/g,'').length)):0;
  const isOwn=r=>own&&r.self&&own.name;
  const title=r=>isOwn(r)?h('span',{class:'own-name'+(long>15?' xs':long>12?' sm':'')},h('span',{},own.name),own.last&&h('span',{},own.last),h('span',{},L('(เรา)','(you)'))):name(r);
  const nick=r=>isOwn(r)&&own.nick&&h('small',{class:'nick'},own.nick);
  const name=r=>L(r.name,r.name.replace('ผู้เรียน ','Learner ').replace('ม.','M.'))+(r.self?L(' (เรา)',' (you)'):'');
  const badge=r=>isOwn(r)?face(own,own.name,'rankBadge'):h('span',{class:'rankBadge'},name(r).replace(/^[เแโใไ]/,'').slice(0,1));
  const xp=r=>Number(r.xp).toLocaleString('en-US',{maximumFractionDigits:1})+' XP';
  const podium=!classes&&rows.length>=3;
  const out=[h('p',{class:'mut'},i===0?roomName:i===1?L('ทั้งระดับชั้น','Grade')+' · '+rows.length+L(' คน',' students'):L('XP เฉลี่ยต่อคน','Average XP per student'))];
  if(podium)out.push(h('div',{class:'podium'},[1,0,2].map(n=>{
   const r=rows[n];return h('div',{class:'place p'+(r.rank-1)},h('span',{class:'place-medal',style:'--src:url('+new URL('assets/medals/place'+r.rank+'.svg',location.href).href+')'},h('img',{src:'assets/medals/place'+r.rank+'.svg',alt:'#'+r.rank})),badge(r),h('b',{},title(r)),nick(r),i===1&&h('small',{},L(r.room,r.room.replace('ม.','M.'))),h('small',{},xp(r)),h('strong',{},'#'+r.rank))
  })));
  out.push(h('ol',{class:'rank-table'},rows.slice(podium?3:0).filter(r=>i||r.rank<=10||r.self).map((r,index)=>h('li',{class:r.self?'own':''},
    h('b',{},'#'+r.rank),!classes&&badge(r),h('div',{},h('strong',{},title(r)),nick(r),i===1&&h('small',{},L(r.room,r.room.replace('ม.','M.'))),classes?h('div',{class:'meter'},h('i',{style:'--room-hue:'+['#b6ed51','#75d8b3','#84cddd','#c6bc85','#9bb6e1','#b3cf89'][index%6]+';width:'+100*r.xp/Math.max(1,rows[0].xp)+'%'})):h('small',{},L('เรียนจบ '+r.done+' คลิป',r.done+' completed'))),
    h('b',{},xp(r)+(classes?L('/คน',' / student'):''))))));
  out.push(h('p',{class:'mut'},classes?L('เรียงตาม XP เฉลี่ยต่อคน รวมสมาชิกทั้งห้อง','Average XP per student, including every class member'):i===1?L('รวมผู้เรียนทั้งระดับชั้น • XP เท่ากันได้อันดับเดียวกัน','All students in your grade · Tied XP shares a rank'):L('แสดง 10 อันดับแรกและอันดับของเรา • XP เท่ากันได้อันดับเดียวกัน','Top 10 and your rank · Equal XP shares a rank')));
  body.replaceChildren(...out)
 }
 labels.forEach((label,i)=>bar.append(h('button',{type:'button',onclick:()=>select(i)},label)));select(location.hash.endsWith('?rooms')?2:0);
 // เปิดหน้าอันดับที่มีโพเดียม: ริบบิ้นโปรยพร้อมเสียงยินดี (ครั้งเดียวต่อการเปิดหน้า)
 if(body.querySelector('.podium'))setTimeout(()=>{if(root.isConnected){confetti();play('cheer')}},350);
 if(old&&room===old)askRoom(clips.length).then(r=>{if(r&&JSON.stringify(r)!==JSON.stringify(old)){room=r;data=r.leaderboard;select(tab)}});
 return root
}
