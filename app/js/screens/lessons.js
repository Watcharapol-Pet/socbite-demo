import {L} from '../lang.js';
import { h } from '../ui.js';
import { tile } from './home.js';

// ปกย่อ (ไฟล์ลงท้าย -s) ถ้ายังไม่ได้ทำปกย่อ ใช้ปกเต็มแทน
export function cover(ep, kind, small = true) {
  const full = `assets/covers/ep${ep}-${kind}.webp`;
  const [width, height] = kind === 'wide' ? [400, 225] : [240, 450];
  const img = h('img', { class: 'cov', src: small ? full.replace('.webp', '-s.webp') : full, alt: '', width, height, loading: small ? 'lazy' : 'eager', decoding: 'async' });
  if (small) img.addEventListener('error', () => { img.src = full; }, { once: true });
  return img;
}

export function lessonsScreen({ course, units, clips, me }) {
  return h('div', { class: 'hub lessons' },
    h('header', { class: 'title' }, h('h1', {}, L('บทเรียน','Lessons')), h('p', {}, L(`เรียนจบ ${me.done.length} จาก ${me.all.length} คลิป`, `${me.done.length} of ${me.all.length} clips completed`))),
    units.map((u) => {
      const list = me.all.filter((c) => c.unit === u.id);
      const done = list.filter((c) => c.state === 'done').length;
      return h('section', { class: 'unit' },
        h('header', {},
          h('div', {}, h('p', {}, L('หน่วยที่ ','Unit ')+u.id), h('h2', {}, u.name)),
          h('a', { class: 'pill', href: `./#unit-${u.id}`, 'aria-label': L(`เส้นทางหน่วยที่ ${u.id} เรียนจบ ${done} จาก ${list.length} คลิป`,`Unit ${u.id} path, ${done} of ${list.length} completed`) }, h('span', { class: 'num' }, `${done}/${list.length}`), L(' · เส้นทาง ›',' · Path ›'))),
        h('div',{class:'meter'},h('i',{style:`width:${100*done/(list.length||1)}%`})),
        posterRow(u.id,list.map((c) => tile(c, me.current))));
    }));
}

// Native horizontal scrolling for touch, with drag support for a mouse or pen.
function posterRow(unit,items) {
  const row=h('ul',{class:'shelf',tabindex:'0','aria-label':L('คลิปหน่วยที่ ','Lessons in unit ')+unit},items);
  let drag=null, moved=false;
  const stop=()=>{
    const d=drag;
    drag=null;
    if(!d || !moved)return;
    const delta=row.scrollLeft-d.left;
    const step=items[1]?.offsetLeft-items[0].offsetLeft || 1;
    const goal=d.left+(Math.abs(delta)>Math.min(30,step*.2)?Math.sign(delta)*step:0);
    row.classList.remove('moving');
    row.scrollTo({left:goal,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  row.addEventListener('dragstart',e=>e.preventDefault());
  row.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary)return;
    moved=false;
    if(e.pointerType!=='touch')drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:row.scrollLeft};
  });
  row.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId)return;
    if(!(e.buttons&1))return stop();
    const dx=e.clientX-drag.x;
    if(!moved){
      if(Math.abs(dx)<6)return;
      if(Math.abs(e.clientY-drag.y)>Math.abs(dx)){drag=null;return;}
      moved=true;
      row.setPointerCapture(e.pointerId);
      row.classList.add('moving');
    }
    row.scrollLeft=drag.left-dx;
  });
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])row.addEventListener(evt,e=>{if(drag?.id===e.pointerId)stop()});
  row.addEventListener('pointerleave',()=>{if(!moved)drag=null});
  row.addEventListener('click',e=>{if(moved && e.detail){e.preventDefault();e.stopPropagation();}moved=false},true);
  row.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const index=items.indexOf(e.target.closest('li'));
    const next=index<0?0:Math.min(items.length-1,Math.max(0,index+(e.key==='ArrowRight'?1:-1)));
    items[next].firstElementChild.focus({preventScroll:true});
    items[next].scrollIntoView({block:'nearest',inline:'nearest'});
  });
  return row;
}
