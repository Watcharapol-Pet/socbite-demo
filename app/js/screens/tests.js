import {h,icon} from '../ui.js';
import {canPost,draft,examState,mustPre} from '../exam.js';

import {L} from '../lang.js';
export function testsMenu(clips,me){
 const exam=examState(),left=clips.length-me.done.length;
 const items=['pre','post'].map((kind,i)=>{
  const result=exam?.[kind]?.done,due=i?canPost(!left):mustPre(),old=due&&draft(kind);
  const label=i?L('หลังเรียน','Post-test'):L('ก่อนเรียน','Pre-test');
  const state=result?result.s+' / '+result.of+L(' คะแนน',' pts'):old?L('ทำค้างไว้','In progress'):due?exam.n+L(' ข้อ',' questions'):i&&left&&!exam?.post?.all?L('เรียนอีก '+left+' คลิป',left+' lessons left'):L('รอครูเปิดสอบ','Not open yet');
  const action=result?L('ดูผลสอบ','Results'):old?(old.over?L('ส่งคำตอบ','Submit'):L('ทำต่อ','Resume')):L('เริ่มสอบ','Start');
  return {kind,label,state,action,result,due}
 });
 const box=h('section',{class:'exam4'}),body=h('div',{class:'exam-body'});
 function tile(it){
  const live=it.result||it.due;
  return h(live?'a':'div',{class:'exam-tile'+(it.due?' ready':''),'aria-label':it.label+' · '+it.state+(live?' · '+it.action:''),href:live?'?exam='+it.kind:null},
   h('div',{},h('b',{},L('สอบ','')+it.label),h('small',{},it.state)),it.result?h('strong',{},it.action):icon(it.due?'pencil':'lock',20))
 }
 const first=items[0].due?0:items[1].due?1:items[0].result?1:0;
 body.className='exam-body designC';
 body.append(tile(items[first]),tile(items[1-first]));
 box.append(h('h2',{class:'sr'},L('แบบทดสอบ','Assessments')),body);
 return box
}
