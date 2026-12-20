// หน้ารวม: หน้าแรก บทเรียน (#lessons) เส้นทางของหน่วย (#unit-2) สมุดการ์ด (#cards) เปิดการ์ด (#card-03) และฉัน (#me) สลับด้วยแถบเมนู · เพิ่มแท็บใหม่ได้ที่ TABS
import { h, icon } from './ui.js';
import { loadCatalog } from './content.js';
import { survey } from './progress.js';
import { account } from './account.js';
import { whoBar } from './who.js';
import { mine, streaks } from './me.js';
import { prepare } from './exam.js';
import { collect, openBell, paintBell } from './notices.js';
import { guestName, isTrial, trialBar } from './teacher.js';
import { allOpen, setOpen } from './lock.js';
import { welcome } from './tour.js';
import { hubHistory } from './nav.js';
import { homeScreen } from './screens/home.js';
import { lessonsScreen } from './screens/lessons.js';
import { unitScreen } from './screens/unit.js';
import { cardsScreen, reviewScreen } from './screens/cards.js';
import { meScreen } from './screens/me.js';

import {L} from './lang.js';
import {face} from './who.js';
import {rankingScreen} from './screens/ranking.js';
const TABS=[
 {id:'lessons',name:L('บทเรียน','Lessons'),icon:'lessons',screen:lessonsScreen},
 {id:'cards',name:L('การ์ด','Cards'),icon:'cards',screen:cardsScreen},
 {id:'home',name:L('หน้าหลัก','Home'),icon:'home',screen:homeScreen},
 {id:'rank',name:L('อันดับ','Ranks'),icon:'trophy',screen:rankingScreen},
 {id:'me',name:L('ฉัน','Me'),icon:'me',screen:meScreen},
];

export async function openHub({ view, toLogin, failed }) {
  document.documentElement.lang=L('th','en');
  const [catalog] = await Promise.all([loadCatalog(), prepare()]);
  const nav = document.getElementById('nav');
  const links = TABS.map((t) => h('a', { 'aria-label': t.name, title:t.name, href: t.id === 'home' ? './#home' : `./#${t.id}` }, icon(t.icon, 26), h('span', {}, t.name)));
  const top=document.querySelector('.top');
  const profileLink=h('a',{class:'mini-profile',href:'./#me','aria-label':L('ฉัน','My profile')});
  const logo=h('a',{class:'home-logo',href:'./#home','aria-label':L('SocBite กลับหน้าหลัก','SocBite • Home'),onclick:e=>{if(document.body.dataset.hub==='home'){e.preventDefault();scrollTo({top:0,behavior:'smooth'});}}},   // อยู่หน้าหลักแล้ว = เลื่อนขึ้นบนสุด
  h('img',{src:'assets/lime.svg',alt:'',width:33,height:33}),'Soc',h('span',{},'Bite'));
  const topTitle=h('div',{class:'top-title'});   // ชื่อเมนู + บรรทัดที่สอง (ทุกเมนูยกเว้นหน้าหลัก)
  top.prepend(logo);top.append(topTitle);top.append(document.getElementById('bell'),profileLink);   // เสียงกับภาษาอยู่ในหน้าฉัน (ครูสั่ง 20 ธ.ค.)
  const fire = document.getElementById('fire');
  let who = null;
  let visit = 0;

  async function paint(moved) {
    const turn = ++visit;
    const me = survey(catalog.clips);
    const unit = catalog.units.find((u) => `#unit-${u.id}` === location.hash);
    const ep = me.all.find((c) => c.seen && `#card-${c.ep}` === location.hash)?.ep;
    const at = location.hash.startsWith('#card-') ? '#cards' : unit ? '#lessons' : location.hash.split('?')[0];
    const found=TABS.findIndex(t=>"#"+t.id===at); const i=found<0?2:found;
    const tab = unit ? { name: unit.name, screen: unitScreen } : ep ? { name: L('การ์ด ','Card ')+'EP.'+ep, screen: reviewScreen } : TABS[i];
    document.body.dataset.step = 'hub';
    document.title = `${tab.name} · SocBite`;
    links.forEach((a, n) => { if (n === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    nav.replaceChildren(...links);
    document.body.dataset.hub=tab.id||'detail';
    const home=tab.id==='home';
    logo.hidden=false;
    profileLink.replaceChildren(face(mine().edit,account()?.profile.name||guestName()));
    nav.hidden = false;
    who?.off();
    who = ['home', 'me'].includes(tab.id) && account() ? whoBar(toLogin, true) : null;
    const el = await tab.screen({ ...catalog, me, unit, ep, who, toLogin, repaint: () => paint() });
    if (turn !== visit) return;   // กดไปหน้าอื่นก่อนการ์ดเปิดเสร็จ
    paintFire();
    ring();
    // หัวข้อของเมนูย้ายขึ้นไปขวาบน (หน้าหลักใช้ปุ่มไฟ แจ้งเตือน โปรไฟล์แทน · หน้ารายละเอียดหน่วย/การ์ดคงหัวข้อเดิม)
    const head=!home&&tab.id&&el.querySelector(':scope > header.title');
    topTitle.replaceChildren(...(head?[head]:[]));
    view.replaceChildren(el);
    scrollTo(0, 0);
    if (moved) view.focus({ preventScroll: true });
  }

  const bell = document.getElementById('bell');
  const ring = () => paintBell(bell, collect(survey(catalog.clips)));
  bell.addEventListener('click', () => openBell(bell));
  addEventListener('socbite:room', ring);

  // จำนวนวันที่เรียนต่อเนื่อง วันนี้ยังไม่ได้เรียนให้ไฟหรี่ไว้
  function paintFire() {
    const { now, today } = streaks(mine().days);
    fire.hidden = !now;
    fire.classList.toggle('out', !today);
    fire.replaceChildren(icon('fire', 22), h('b', { 'aria-hidden': 'true' }, now));   // ปุ่มกลม: ไฟ + เลขวันมุมล่างขวา (ชื่อเต็มอยู่ใน aria-label)
    fire.title=L('เรียนต่อเนื่อง '+now+' วัน','Study streak • '+now+' days');
    fire.setAttribute('aria-label', L(`เรียนต่อเนื่อง ${now} วัน${today ? '' : ' วันนี้ยังไม่ได้เรียน'}`,fire.title));
  }

  const route = hubHistory((m) => paint(m).catch(failed));   // ปัดย้อนกลับขึ้นทีละชั้น (nav.js)
  // ข้อมูลจากชีตมาถึงหลังเปิดหน้าแล้ว วาดใหม่ที่เดิม ยกเว้นกำลังพิมพ์หรือเปิดหน้าต่างอยู่
  addEventListener('socbite:fresh', () => {
    if (view.querySelector('form:not([hidden])') || document.querySelector('dialog[open]')) return;
    const y = scrollY;
    paint().then(() => scrollTo(0, y)).catch(failed);
  });
  // กดย้อนกลับมาจากบทเรียน ให้ความคืบหน้าเป็นปัจจุบัน
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  trialBar([[L('เมนูทดลอง','Preview'),()=>location.href='./preview.html'],!account() && [L('เข้าสู่ระบบ','Sign in'), toLogin], [allOpen() ? L('ล็อกตามลำดับ','Lock in order') : L('ปลดล็อกทุกคลิป','Unlock all'), () => { setOpen(!allOpen()); location.reload(); }]].filter(Boolean));
  await route.first();
  if (document.body.dataset.hub === 'home' && (!isTrial || account() || new URLSearchParams(location.search).has('tour'))) welcome();
}
