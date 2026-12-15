import {h} from './ui.js';
export let english=false;
try{english=localStorage.getItem('socdemo.lang')==='en'}catch{}
export const L=(th,en)=>english?en:th;
export function language(){
 return h('button',{type:'button',class:'language',title:L('เปลี่ยนเป็นภาษาอังกฤษ','Switch to Thai'),'aria-label':L('เปลี่ยนเป็นภาษาอังกฤษ','Switch to Thai'),onclick:e=>{
   english=!english;
   try{localStorage.setItem('socdemo.lang',english?'en':'th')}catch{}
   if(document.body.dataset.step==='hub')location.reload();
   else{
     const b=e.currentTarget;
     dispatchEvent(new Event('socbite:language'));
     b.textContent=L('TH','EN');
     b.title=L('เปลี่ยนเป็นภาษาอังกฤษ','Switch to Thai');
     b.setAttribute('aria-label',b.title);
   }
 }},L('TH','EN'))
}
