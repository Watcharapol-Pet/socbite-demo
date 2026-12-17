// หน้าแบบทดสอบ (?exam=pre / ?exam=post): คำชี้แจง → ทีละข้อ → ตรวจก่อนส่ง → ผล
import { h, icon, clock, biting, waiting } from '../ui.js';
import { examCover } from '../exam-cover.js';
import { music, onSoundChange, prepareExam, soundOn, toggleSound } from '../sound.js';
import { begin, canPost, draft, examState, forgetDraft, NAME, saveDraft, submit } from '../exam.js';
import { scoreCard } from './result.js';

const LETTER = ['ก', 'ข', 'ค', 'ง'];
const RETRY = ['offline', 'busy', 'server_error', 'closed'];
const WHY = {
  offline: 'ติดต่อชีตของครูไม่ได้ ลองเช็กอินเทอร์เน็ตแล้วกดอีกครั้ง',
  exam_closed: 'ครูยังไม่เปิดให้สอบ',
  not_yet: 'สอบได้เมื่อเรียนครบทุกคลิป ถ้าเพิ่งเรียนจบ รอสักครู่แล้วกดอีกครั้ง',
  closed: 'ครูปิดรับข้อมูลอยู่ ถามครูก่อนนะ',
  login_again: 'ต้องเข้าสู่ระบบใหม่ก่อนสอบ',
};
const rest = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function examScreen({ kind, clips, units, me, view, toLogin }) {
  let d = null;             // คำตอบที่กำลังทำ
  let stop = () => {};      // หยุดนาฬิกาตอนเลิกทำ
  const show = (el) => { view.replaceChildren(el); scrollTo(0, 0); view.focus({ preventScroll: true }); };
  const home = () => h('a', { class: 'btn2', href: './' }, 'กลับหน้าแรก');
  const page = (...kids) => h('div', { class: 'exam-note' }, kids);

  // ปรับปุ่มเสียงตามค่าจริง และเลิกติดตามเองเมื่อออกจากหน้านั้น
  function listen(btn, paint) {
    let seen = false;
    const off = onSoundChange(() => { seen ||= btn.isConnected; if (seen && !btn.isConnected) off(); else paint(); });
    paint();
    return off;
  }

  /* ---------- คำชี้แจง ---------- */
  function intro() {
    const exam = examState();
    if (exam?.[kind].done) return result();
    const old = draft(kind);
    if (old?.over) { d = old; return send(); }   // กดส่งแล้วแต่ยังไม่ถึงครู
    if (old?.end && old.end < Date.now()) {      // ปิดแอปไปจนหมดเวลา
      if (Object.keys(old.answers).length) { d = old; return close('time'); }
      forgetDraft(kind);
    }
    if (!exam?.[kind].open || (kind === 'post' && !canPost(me.done.length === clips.length))) {
      const text = kind === 'post' && exam?.post.open ? `สอบได้เมื่อเรียนครบ ${clips.length} คลิป ตอนนี้เรียนจบแล้ว ${me.done.length} คลิป` : exam?.n ? WHY.exam_closed : 'ยังไม่มีข้อสอบในระบบ ครูต้องวางข้อสอบในชีตก่อน';
      return show(h('div', { class: 'exam-intro shut' }, examCover(kind), h('section', { class: 'card' }, h('p', {}, icon('lock', 20), h('span', {}, text)), home())));
    }
    const say = h('p', { role: 'alert' });
    const go = h('button', { type: 'button', class: 'btn', onclick: start }, draft(kind) ? 'ทำต่อ' : 'เริ่มทำ');
    async function start() {
      go.disabled = true;
      say.replaceChildren(biting(60), h('span', {}, 'กำลังเปิดข้อสอบ…'));
      const res = await begin(kind, clips.length);
      if (res.ok && !res.draft) return result();
      if (res.ok) { d = res.draft; return run(); }
      go.disabled = false;
      say.textContent = WHY[res.error] ?? 'เปิดข้อสอบไม่สำเร็จ ลองกดอีกครั้ง';
      if (res.error === 'login_again') go.replaceWith(h('button', { type: 'button', class: 'btn', onclick: toLogin }, 'เข้าสู่ระบบ'));
      return null;
    }
    const line = (mark, text) => h('li', {}, h('i', { 'aria-hidden': 'true' }, icon(mark, 20)), h('span', {}, text));
    const fact = (n, unit) => h('li', {}, h('b', { class: 'num' }, n), h('span', {}, unit));
    prepareExam();
    const name = h('small', {});
    const flip = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': 'เสียงนาฬิกาและเพลง', onclick: toggleSound }, h('i'));
    listen(flip, () => { flip.setAttribute('aria-checked', soundOn()); name.textContent = soundOn() ? 'เปิดอยู่ ปิดได้ทุกเมื่อระหว่างทำ' : 'ปิดอยู่'; });
    return show(h('div', { class: 'exam-intro' },
      examCover(kind),
      h('ul', { class: 'exam-facts' }, fact(exam.n, 'ข้อ'), exam.minutes > 0 && fact(exam.minutes, 'นาที'), fact(1, 'ครั้ง')),
      h('section', { class: 'card' },
        h('ul', { class: 'rules' },
          line('back', 'ย้อนกลับไปแก้คำตอบได้จนกว่าจะกดส่ง'),
          exam.minutes > 0 && line('clock', 'ครบเวลาแล้วแอปส่งคำตอบให้เอง'),
          line('eye', 'ทำด้วยตัวเองนะ ครูเห็นจำนวนครั้งที่ออกจากหน้านี้')),
        h('div', { class: 'hear' }, h('i', { 'aria-hidden': 'true' }, icon('music', 20)), h('div', {}, h('b', {}, 'เสียงนาฬิกาและเพลง'), name), flip),
        say, go)));
  }

  /* ---------- ทำข้อสอบ ---------- */
  function run() {
    const n = d.items.length;
    let shown = Date.now();
    document.body.dataset.exam = 'run';
    const time = h('b', { class: 'num' });
    const left = h('span', { class: 'clock', role: 'timer', hidden: d.end == null }, 'เหลือ ', time);
    const count = h('h1', { tabindex: '-1' });
    const mute = h('button', { type: 'button', class: 'icon-btn hush', onclick: toggleSound });
    const unhear = onSoundChange(paintMute);
    function paintMute() { mute.replaceChildren(icon(soundOn() ? 'sound' : 'mute', 20)); mute.setAttribute('aria-label', soundOn() ? 'ปิดเสียง' : 'เปิดเสียง'); mute.classList.toggle('off', !soundOn()); }
    paintMute();
    const tools = h('div', { class: 'tools' }, mute, left);
    const head = h('header', {}, count);
    const q = h('p', { class: 'q', id: 'q' });
    const opts = h('div', { class: 'opts', role: 'radiogroup', 'aria-labelledby': 'q' });
    const map = h('ol', { class: 'map', 'aria-label': 'ไปที่ข้อ' });
    const back = h('button', { type: 'button', class: 'btn2', onclick: () => go(d.at - 1) }, 'ก่อนหน้า');
    const next = h('button', { type: 'button', class: 'btn', onclick: () => (d.at < n - 1 ? go(d.at + 1) : review()) });
    const el = h('div', { class: 'exam-run' }, head, h('section', { class: 'card ask' }, q), opts, map, h('footer', {}, back, next));

    const done = (it) => d.answers[it.n] != null;
    const marks = (list, at) => list.replaceChildren(...d.items.map((it, i) => h('li', {}, h('button', {
      type: 'button', class: done(it) ? 'has' : null, 'aria-current': i === at ? 'step' : null, 'aria-label': `ข้อ ${i + 1}${done(it) ? ' ตอบแล้ว' : ' ยังไม่ตอบ'}`, onclick: () => go(i),
    }, i + 1))));

    // เวลาที่ใช้กับข้อนี้ และเก็บลงเครื่องทุกครั้งที่ขยับ
    function bank() {
      const { n: id } = d.items[d.at];
      d.sec[id] = (d.sec[id] ?? 0) + (Date.now() - shown) / 1000;
      shown = Date.now();
      saveDraft(kind, d);
    }
    function paint() {
      const it = d.items[d.at];
      count.replaceChildren('ข้อ ', h('span', { class: 'num' }, d.at + 1), h('small', {}, ` จาก ${n}`));
      head.replaceChildren(count, tools);
      q.textContent = it.q;
      opts.replaceChildren(...it.a.map((o, i) => h('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(d.answers[it.n] === o.k), onclick: (e) => pick(it, o, e.currentTarget) },
        h('b', {}, LETTER[i]), h('span', {}, o.t))));
      back.disabled = d.at === 0;
      next.textContent = d.at < n - 1 ? 'ข้อถัดไป' : 'ตรวจก่อนส่ง';
      marks(map, d.at);
    }
    function pick(it, o, btn) {
      d.answers[it.n] = o.k;
      for (const b of opts.children) b.setAttribute('aria-checked', b === btn);
      marks(map, d.at);
      bank();
    }
    function go(i) {
      if (el.isConnected) bank(); else { shown = Date.now(); view.replaceChildren(el); }
      d.at = i;
      saveDraft(kind, d);
      paint();
      scrollTo(0, 0);
      count.focus({ preventScroll: true });
    }

    function review() {
      bank();
      const miss = d.items.findIndex((it) => !done(it));
      const list = h('ol', { class: 'map', 'aria-label': 'ไปที่ข้อ' });
      marks(list);
      show(h('div', { class: 'exam-run check' },
        h('header', {}, h('h1', {}, miss < 0 ? 'ตอบครบทุกข้อแล้ว' : `ยังไม่ตอบ ${d.items.filter((it) => !done(it)).length} ข้อ`), tools),
        h('p', { class: 'mut' }, miss < 0 ? 'แตะเลขข้อเพื่อกลับไปดูหรือแก้ได้ ส่งแล้วแก้ไม่ได้' : 'แตะเลขข้อที่ยังไม่มีสีเพื่อกลับไปทำ ข้อที่ไม่ตอบจะไม่ได้คะแนน'),
        list,
        h('footer', {}, h('button', { type: 'button', class: 'btn2', onclick: () => go(miss < 0 ? d.at : miss) }, miss < 0 ? 'กลับไปดู' : 'ทำต่อ'),
          h('button', { type: 'button', class: 'btn', onclick: () => close('hand') }, 'ส่งคำตอบ'))));
    }

    // ออกไปแอปหรือแท็บอื่น นับให้ครูเห็น
    const hide = () => {
      if (document.visibilityState !== 'hidden') { shown = Date.now(); return; }
      d.away += 1;
      if (el.isConnected) bank(); else saveDraft(kind, d);
    };
    document.addEventListener('visibilitychange', hide);
    let tune = 'exam';
    const beat = () => {
      const s = Math.max(0, Math.ceil((d.end - Date.now()) / 1000));
      time.textContent = clock(s);
      left.classList.toggle('late', s <= 120);
      const song = s <= 120 ? 'late' : 'exam';   // สองนาทีสุดท้ายเข็มเดินถี่ขึ้น
      if (song !== tune) music(tune = song);
      if (!s) { if (el.isConnected) bank(); close('time'); }
    };
    const tick = d.end == null ? 0 : setInterval(beat, 500);
    stop = () => { music(''); unhear(); clearInterval(tick); document.removeEventListener('visibilitychange', hide); delete document.body.dataset.exam; };
    show(el);
    paint();
    if (tick) beat();
    if (tune === 'exam') music('exam');
  }

  /* ---------- ส่ง ---------- */
  function close(how) {
    stop();
    const now = d.end == null ? Date.now() : Math.min(Date.now(), d.end);
    d = { ...d, over: how, used: Math.round((now - d.from) / 1000) };
    saveDraft(kind, d);
    return send(how === 'time' ? Math.random() * 5000 : 0);   // หมดเวลาพร้อมกันทั้งห้อง ทยอยส่ง
  }

  async function send(first = 0) {
    const say = h('p', { role: 'status' }, 'กำลังส่งคำตอบ…');
    show(waiting(say, { title: d.over === 'time' && 'หมดเวลาแล้ว', hint: 'คำตอบเก็บไว้ในเครื่องนี้แล้ว อย่าเพิ่งปิดหน้านี้' }));
    await rest(first);
    for (let turn = 1; say.isConnected; turn += 1) {
      const res = await submit(kind);
      if (res.ok) return result(true);
      if (!RETRY.includes(res.error)) {
        const again = res.error === 'login_again';
        return show(page(h('h1', {}, 'ส่งยังไม่สำเร็จ'), h('p', {}, again ? 'เข้าสู่ระบบใหม่ด้วยเลขประจำตัวเดิม แล้วแอปจะส่งคำตอบให้' : 'คำตอบยังอยู่ในเครื่องนี้ บอกครูแล้วลองส่งอีกครั้ง'),
          h('button', { type: 'button', class: 'btn', onclick: again ? toLogin : () => send() }, again ? 'เข้าสู่ระบบ' : 'ลองส่งอีกครั้ง'), home()));
      }
      say.textContent = res.error === 'closed' ? 'ครูปิดรับข้อมูลอยู่ แอปจะลองส่งใหม่ให้เอง' : 'ยังส่งไม่ได้ แอปกำลังลองใหม่ให้เอง';
      await rest(Math.min(20000, 2500 * turn) + Math.random() * 3000);
    }
    return null;
  }

  /* ---------- ผล ---------- */
  function result(fresh) {
    const first = me.all.find((c) => c.state === 'new');
    show(h('div', { class: 'exam-done' },
      fresh && h('p', { class: 'sent', role: 'status' }, icon('check', 22), 'ส่งคำตอบแล้ว'),
      scoreCard(examState(), kind, units),
      kind === 'pre' && first?.ep === '01' && h('a', { class: 'btn', href: '?ep=01' }, 'เริ่มเรียนคลิปแรก'), home()));
  }

  intro();
}
