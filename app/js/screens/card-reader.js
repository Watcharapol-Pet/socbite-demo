import {L} from '../lang.js';
import { h, icon } from '../ui.js';

export function cardFront(ep, lazy = false) {
  const image = h('img', {
    src: `assets/card-fronts/ep${ep}.webp`, alt: '', width: 410, height: 574,
    loading: lazy ? 'lazy' : 'eager', decoding: 'async',
  });
  return image;
}

import { soundOn } from '../sound.js';
let audio;
function effect(open){
 if(!soundOn())return;
 try{
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return;
 const ac=audio??=new AC();
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 const t=ac.currentTime+.01;
 function play(src,at,amp,len,attack){
  const g=ac.createGain();g.gain.setValueAtTime(0,at);
  g.gain.linearRampToValueAtTime(amp,at+attack);
  g.gain.exponentialRampToValueAtTime(.0001,at+len);
  src.connect(g);g.connect(ac.destination);src.start(at);src.stop(at+len+.01)
 }
 if(open){
  [659.26,987.77].forEach((hz,k)=>{const o=ac.createOscillator();o.frequency.value=hz;play(o,t+k*.078,.085,.29,.007)})
 }else{
  const buf=ac.createBuffer(1,Math.floor(ac.sampleRate*.21),ac.sampleRate),data=buf.getChannelData(0);
  let prev=0;for(let n=0;n<data.length;n++){prev=.72*prev+.28*(Math.random()*2-1);data[n]=prev}
  const paper=ac.createBufferSource();paper.buffer=buf;play(paper,t,.28,.2,.055);
  const tap=ac.createOscillator();tap.type='triangle';tap.frequency.setValueAtTime(360,t+.14);tap.frequency.exponentialRampToValueAtTime(135,t+.19);play(tap,t+.14,.055,.065,.002)
 }
 }catch{}
}
export const cardBand=ep=>h('span',{class:'sb-band'},h('img',{class:'sb-orb',src:'assets/lime.svg',alt:''}),'Soc',h('span',{},'Bite'),h('em',{},'EP.'+ep));

// opened = การ์ดที่เคยเปิดแล้ว ไม่ต้องขึ้นภาพล็อกอีก
export function cardReader(lesson, memo, actions, onRead, opened = false) {
 const {ep,card}=lesson;
 let state=opened || memo.classList.contains('saved') || actions.classList.contains('turns') ? 'front':'hidden';
 let until=0,read=false;
 const img=cardFront(ep), back=h('img',{class:'pack-back',src:'assets/card-backs/ep'+ep+'.webp',alt:''});
 const cover=h('span',{class:'sb-face pack-front'},img,cardBand(ep));
 const veil=h('span',{class:'sb-face sb-veil'},cardFront(ep),h('span',{class:'sb-msg'},L('คุณได้รับการ์ดใหม่!','New card unlocked!')),h('span',{class:'sb-seal'},icon('lock',48)),h('span',{class:'sb-tap'},L('แตะเพื่อเปิดการ์ด','Tap to reveal')),h('small',{},'EP.'+ep+L(' · การ์ดสะสม',' · Collectible')));
 const button=h('button',{type:'button',class:'pack'},cover,back,veil);
 const hint=h('p',{class:'pack-hint','aria-live':'polite'});
 const area=h('div',{class:'pack-actions'},actions);
 const page=h('section',{class:'pack-page'},button,hint,area);
 function paint(){
  const hidden=state==='hidden', reverse=state==='back';
  button.classList.toggle('sb-opened',!hidden);
  button.classList.toggle('sb-flip',reverse);
  cover.classList.toggle('sb-shine',state==='front');
  area.hidden=hidden;
  hint.textContent=hidden?'':reverse?L('แตะเพื่อกลับหน้าปก','Tap to see the front'):L('แตะเพื่อพลิกอ่านสรุป','Tap to read the summary');
  button.setAttribute('aria-label',hidden?L('เปิดการ์ด EP.','Reveal EP.')+ep:(reverse?L('ด้านหลังการ์ด ','Card back: '):'')+card.title+' '+hint.textContent);
 }
 button.addEventListener('click',()=>{
  if(performance.now()<until)return;
  until=performance.now()+460;
  effect(state==='hidden');
  state=state==='front'?'back':'front';
  paint();
  if(state==='back'&&!read){read=true;onRead()}
 });
 // ภาพการ์ดโหลดไม่ขึ้น (เน็ตหลุด/ไฟล์หาย): บอกนักเรียน ให้ลองใหม่ได้ และไม่ติดอยู่หน้านี้ (ปุ่มไปต่อยังกดได้)
 const broken=h('div',{class:'pack-broken',role:'alert',hidden:true},
  h('p',{},L('โหลดการ์ดไม่สำเร็จ','Card did not load')),
  h('button',{type:'button',class:'pack-retry',onclick:retry},icon('back',18),L('ลองใหม่','Retry')));
 function retry(){
  broken.hidden=true;
  button.querySelectorAll('img[data-bad]').forEach(i=>{delete i.dataset.bad;i.src=i.src.split('?')[0]+'?r='+Date.now()});
 }
 button.querySelectorAll('img').forEach(i=>i.addEventListener('error',()=>{i.dataset.bad='1';broken.hidden=false;area.hidden=false}));
 page.insertBefore(broken,area);
 paint();
 return page;
}
