import {watchLabels} from './lesson-labels.js';
import {language,L} from './lang.js';
import {mine} from './me.js';
import {face} from './who.js';
import {openBell,paintBell,collect} from './notices.js';
import {previewPlayer} from './preview-player.js';
import { h, icon } from './ui.js';
import { loadCatalog, loadLesson } from './content.js';
import { survey } from './progress.js';
import { createSession } from './session.js';
import { goalScreen } from './screens/goal.js';
import { videoScreen } from './screens/video.js';
import { cardScreen } from './screens/card.js';
import { quizScreen } from './screens/quiz.js';
import { finishScreen } from './screens/finish.js';
import { clear, drop, load, read, savedEps } from './store.js';
import { initSound, onSoundChange, play, soundOn, toggleSound } from './sound.js';
import { guest, guestName, isTrial, trialBar } from './teacher.js';
import { loginScreen } from './screens/login.js';
import { keepTeacher, openTeach, token as teacherToken } from './screens/teach.js';
import { account, call, forget, restore, signIn } from './account.js';
import { flush, holdFor, receive, start } from './sync.js';
import { openHub } from './hub.js';
import { onTrial, prepare } from './exam.js';
import { examScreen } from './screens/exam.js';
import { DEMO } from './config.js';
import { keyScreen } from './screens/key.js';
import { coachOf } from './coach.js';
import { recapFor } from './recap.js';
import { recapScreen } from './screens/recap.js';

const STEPS = [
  { id: 'goal', name: 'เป้าหมาย', screen: goalScreen },
  { id: 'video', name: 'คลิป', screen: videoScreen },
  { id: 'card', name: 'การ์ดสรุป', screen: cardScreen },
  { id: 'quiz', name: 'ควิซฝึก', screen: quizScreen },
  { id: 'finish', name: 'ประเมินตัวเองและรับเหรียญ', screen: finishScreen },
];

const view = document.getElementById('screen');
const steps = document.getElementById('steps');

const xpChip = document.getElementById('xp');
let session = null;
let current = null;

// หน้าจอคืนค่าเป็นกล่องเดียว หรือ { el, mounted, destroy, skip: [ข้อความ, ฟังก์ชัน] } ถ้ามีงานต้องเริ่มและเลิก
function show(lesson, i) {
  current?.destroy?.();
  steps.replaceChildren(...STEPS.map((s, n) =>
    h('li', { class: n < i ? 'done' : n === i ? 'now' : null, 'aria-current': n === i ? 'step' : null }, h('span', {}, s.name))));
  const { screen, id } = STEPS[i];
  document.body.dataset.step = id;
  if (i > 0) {
    session.reach(i);
    session.log('step', { step: id });
    flush();
  }
  const far = Math.max(1, session.state.step);
  const made = screen(lesson, {
    session,
    ...(lesson.previewClock?{demo:true,playerFactory:previewPlayer}:{}),
    next: () => lesson.previewClock && id==='video' ? location.assign('./preview.html') : show(lesson, i + 1),
    go: (to) => show(lesson, STEPS.findIndex((s) => s.id === to)),
    resume: { id: STEPS[far].id, go: () => show(lesson, quizOver(lesson, far) ? far + 1 : far) },
    restart: () => { session.restart(); show(lesson, 1); },
  });
  current = made instanceof Element ? { el: made } : made;
  // แถบชื่อ/สถานะบันทึกไม่ขึ้นในหน้าบทเรียน (ครูสั่ง 2569-12-19) สถานะดูได้ที่หน้าแรก
  view.replaceChildren(current.el);
  trialBar([
    ['เมนูทดลอง',()=>location.href='./preview.html'],
    current.skip,
    !lesson.previewClock && i > 0 && i < STEPS.length - 1 && ['ข้ามขั้นนี้', () => show(lesson, i + 1)],
    !lesson.previewClock && ['ดูข้อมูล', () => { location.href = `report.html?ep=${lesson.ep}`; }],
    i === 0 && !account() && ['เข้าสู่ระบบ', () => { location.search = `?ep=${lesson.ep}&login=1`; }],
    !lesson.previewClock && i > 0 && !account() && ['เริ่มใหม่', () => { location.search = `?ep=${lesson.ep}&reset=1`; }],
  ].filter(Boolean));
  current.mounted?.();
  if (isTrial && id === 'quiz') nudgeSample(lesson);
  scrollTo(0, 0);
  if (i > 0) view.focus({ preventScroll: true });
}

// ครูดูตัวอย่างคำเตือน: ?step=quiz&nudge=slow (เร็วและผิด) · rush (ยังเดา) · stuck (ผิดซ้ำ) · better (ดีขึ้น)
function nudgeSample(lesson) {
  const kinds = { slow: 'เตือนครั้งแรก', rush: 'ยังเดาต่อ', stuck: 'ผิดหลายครั้ง', better: 'ดีขึ้นแล้ว' };
  const kind = params.get('nudge');
  if (!kinds[kind]) return;
  const see = coachOf(lesson, session);
  const play = (k) => { document.querySelector('dialog[open]')?.close(); see.sample(k, current.el); };
  trialBar([['เมนูทดลอง', () => { location.href = './preview.html'; }], ...Object.entries(kinds).map(([k, name]) => [name, () => play(k)])]);
  play(kind);
}

// ปิดแอปหลังตอบควิซข้อสุดท้ายแต่ยังไม่กดไปต่อ
const quizOver = (lesson, i) => STEPS[i].id === 'quiz' && session.state.quizAt >= lesson.quiz.length;

function showXp(total) {
  xpChip.hidden = false;
  xpChip.textContent = `${total} XP`;
  xpChip.classList.remove('bump');
  void xpChip.offsetWidth;   // เริ่มแอนิเมชันใหม่ทุกครั้งที่ได้ XP
  xpChip.classList.add('bump');
}

initSound();
document.getElementById('home').append(icon('home', 22));
const soundBtn = document.getElementById('sound');
const paintSound = () => {
  soundBtn.replaceChildren(icon(soundOn() ? 'sound' : 'mute', 22));
  soundBtn.classList.toggle('on', soundOn());   // เปิดเสียง = มีแสง
  soundBtn.setAttribute('aria-label', soundOn() ? 'ปิดเสียงทั้งหมด' : 'เปิดเสียง');
};
soundBtn.addEventListener('click', toggleSound);
onSoundChange(paintSound);
paintSound();

const params = new URLSearchParams(location.search);
const ep = params.get('ep');   // ไม่มี = หน้าแรก
const test = ep ? null : ['pre', 'post', 'key'].find((k) => k === params.get('exam'));   // แบบทดสอบ และเฉลย
const here = ep ? `${location.pathname}?ep=${encodeURIComponent(ep)}` : test ? `${location.pathname}?exam=${test}` : location.pathname;
const cleanUrl = () => history.replaceState(null, '', here + location.hash);
const toLogin = () => { location.href = DEMO ? '../' : `${location.pathname}?login=1`; };

function lessonTools(){
 const top=document.querySelector('.top');
 if(top.querySelector('.mini-profile'))return;
 const bell=document.getElementById('bell');
 const photo=h('a',{class:'mini-profile',href:'./#me','aria-label':L('ฉัน','My profile')},face(mine().edit,account()?.profile.name||guestName()));
 top.append(language(),bell,photo);
 bell.addEventListener('click',()=>openBell(bell));
 paintBell(bell,[]);
 loadCatalog().then(c=>paintBell(bell,collect(survey(c.clips)))).catch(()=>{});
}
async function open() {
  if(ep||test){lessonTools();watchLabels();}
  if (account()) start();
  if (ep) return openLesson();
  if (test) return openExam().catch(failed);
  return openHub({ view, toLogin, failed }).catch(failed);
}

async function openExam() {
  const [catalog] = await Promise.all([loadCatalog(), prepare()]);
  document.body.dataset.step = 'exam';
  document.title = 'แบบทดสอบ · SocBite';
  trialBar(!onTrial() ? [] : [['ล้างผลสอบทดลอง', () => { ['exam', 'trial-exam', 'trial-picks', 'test-pre', 'test-post'].forEach((k) => drop(k, true)); location.reload(); }]]);
  if (test === 'key') return keyScreen({ ...catalog, view });
  return examScreen({ ...catalog, kind: test, me: survey(catalog.clips), view, toLogin: () => { forget(); openLogin(); } });
}

function failed(err) {
  console.error(err);
  view.replaceChildren(h('div', { class: 'message', role: 'alert' },
    h('h1', {}, ep ? 'เปิดบทเรียนไม่สำเร็จ' : 'เปิดหน้าแรกไม่สำเร็จ'),
    h('p', {}, 'ลองเช็กอินเทอร์เน็ต แล้วกดลองใหม่'),
    h('button', { type: 'button', class: 'btn2', onclick: () => location.reload() }, 'ลองใหม่')));
}

async function openLesson() {
  try {
    if (!/^\d{2}$/.test(ep)) throw new Error('เลขตอนไม่ถูกต้อง');
    // เปิดลิงก์ของคลิปที่ยังล็อกอยู่ ให้กลับไปหน้าแรก (ครูทดลองในเครื่องเข้าได้ทุกคลิป)
    if (!isTrial && survey((await loadCatalog()).clips).all.find((c) => c.ep === ep)?.needs) return location.replace('./');
    const lesson = await loadLesson(ep);
    if(isTrial && !account() && params.has('focus')){
      const index=Math.max(0,Number(params.get('focus'))||0);
      lesson.previewClock=true;
      lesson.stops=lesson.stops.slice(index,index+1);
      if(!lesson.stops.length)throw Error('ไม่พบจุดหยุดถาม');
      lesson.stops[0].resumeAt=null;
    }
    document.title = `EP.${lesson.ep} ${lesson.title} · SocBite`;
    if (isTrial && !account() && params.has('reset')) {   // ล้างข้อมูลทดลองในเครื่อง
      clear(ep);
      cleanUrl();
    }
    session = createSession(lesson, (total) => { showXp(total); play('coin'); });
    if(lesson.previewClock)session.state.clip.at=Math.max(0,lesson.stops[0].at-1.2);
    if (session.xp) showXp(session.xp);
    // ครูตรวจงานในเครื่อง: ข้ามไปขั้นที่ต้องการได้ เช่น ?step=quiz (ใช้ไม่ได้บนเว็บจริง)
    const jump = isTrial ? STEPS.findIndex((s) => s.id === params.get('step')) : -1;
    // ทบทวนก่อนเรียน: ขึ้นครั้งเดียวก่อนเริ่มบทรอบแรก ไม่มีข้อที่เข้าเงื่อนไขก็เริ่มเรียนทันที (ครูทดลองใช้ ?recap บังคับให้ขึ้น)
    const fresh = session.state.round === 1 && session.state.step === 0 && !session.state.recapSeen;
    if (!lesson.previewClock && jump < 0 && (fresh || isTrial && params.has('recap'))) {
      const items = await recapFor(lesson).catch(() => []);
      if (items.length) return openRecap(lesson, items);
    }
    show(lesson, Math.max(0, jump));
  } catch (err) { failed(err); }
}

function openRecap(lesson, items) {
  document.body.dataset.step = 'recap';
  current?.destroy?.();
  current = recapScreen(items, { session, done: () => show(lesson, 0) });
  view.replaceChildren(current.el);
  trialBar([['เมนูทดลอง', () => location.href = './preview.html'], ['ข้ามไปบทเรียน', () => show(lesson, 0)]]);
}

// กลับมาหน้านี้ด้วยปุ่มย้อนกลับ (หน้าเดิมที่เบราว์เซอร์จำไว้) ให้กลับไปบนสุดเสมอ
addEventListener('pageshow', (e) => { if (e.persisted && document.body.dataset.step === 'login') scrollTo(0, 0); });

function openLogin(notice) {
  document.body.dataset.step = 'login';
  scrollTo(0, 0);
  document.documentElement.lang=L('th','en'); document.title=L('เข้าสู่ระบบ','Sign in')+' · SocBite';
  view.replaceChildren(loginScreen({
    teacher: params.get('login')==='teacher',
    // สลับครู/นักเรียนในหน้าเดิม ไม่โหลดหน้าใหม่ (เดิมโหลดใหม่ → มีแถบโหลดของ Chrome และหน้าวูบ)
    swap: (who) => {
      if (who === 'teacher' && teacherToken()) { location.search = '?login=teacher'; return; }
      history.replaceState(null, '', `${location.pathname}?login=${who}`); params.set('login', who); openLogin();
    },
    teach: (r) => { keepTeacher(r.token); history.replaceState(null, '', `${location.pathname}?teacher`); teacher(r.data); },
    notice,
    leave: isTrial && (() => { location.href = here; }),
    done: (r, remember) => {
      signIn(r, remember);
      receive(r);
      markFresh();
      cleanUrl();
      params.delete('login');
      open();
    },
  }));
}

// เปิดแอปครั้งแรกของแท็บ ถามชีตก่อนว่าเรียนถึงไหนจากเครื่องอื่น ถ้าเน็ตช้าใช้ของในเครื่องไปเลย
const FRESH = 'socdemo.fresh';
const markFresh = () => { try { sessionStorage.setItem(FRESH, account().profile.id); } catch { /* ถามใหม่ครั้งหน้า */ } };
const AGAIN = 'ต้องเข้าสู่ระบบใหม่ คำตอบที่ทำไว้ยังอยู่ครบ';
const again = () => { try { const on = sessionStorage.getItem('socdemo.again'); sessionStorage.removeItem('socdemo.again'); return on ? AGAIN : undefined; } catch { return undefined; } };
const localState = () => JSON.stringify([read('exam', true), read('me', true), read('news', true), account()?.profile, savedEps().map(load)]);
const isFresh = () => { try { return sessionStorage.getItem(FRESH) === account().profile.id; } catch { return false; } };

// แดชบอร์ดครู (?teacher=sample ดูข้อมูลตัวอย่าง ได้เฉพาะในเครื่องครู)
async function teacher(first) {
  const sample = !first && (DEMO || isTrial && params.get('teacher') === 'sample') ? await import('./teach-sample.js') : null;
  return openTeach({ view, first: sample ? sample.data() : first, sample, out: () => { location.href = DEMO ? '../' : `${location.pathname}?login=teacher`; } }).catch(failed);
}

if (DEMO) params.delete('login');
restore();
if (params.has('teacher')) teacher();
else if (params.get('login')==='teacher') { if (teacherToken()) { history.replaceState(null, '', `${location.pathname}?teacher`); teacher(); } else openLogin(); }
else if (params.has('login') && !account()) openLogin(again());
else if (!account()) { if (guest) open(); else openLogin(); }
else if (isFresh()) open();
else {
  // หน้ารวมเคยเปิดในเครื่องนี้แล้ว ขึ้นให้เห็นเลย แล้วปรับตามชีตทีหลัง · บทเรียนและข้อสอบยังรอชีตก่อน
  const quick = !ep && !test && !!read('exam', true);
  const token = account().token;
  const job = call({ action: 'load', token }, { wait: 6000 }).then((r) => {
    if (account()?.token !== token) return;
    if (r.error === 'login_again') {
      forget();
      if (!quick) return openLogin(AGAIN);
      try { sessionStorage.setItem('socdemo.again', '1'); } catch { /* ไม่มีข้อความบอก แต่เข้าใหม่ได้ */ }
      return toLogin();
    }
    if (r.ok) { const before = localState(); receive(r); markFresh(); if (quick && localState() !== before) dispatchEvent(new Event('socbite:fresh')); }
    if (!quick) return open();
  }).catch(failed);
  if (quick) { holdFor(job); open(); }
}
