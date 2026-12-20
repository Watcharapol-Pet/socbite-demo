import { feedback } from './feedback.js';
import { timer as thinkTimer } from '../timing.js';
import { coachOf } from '../coach.js';
import { h, icon, clock, biting } from '../ui.js';
import { L } from '../lang.js';
import { createPlayer } from '../player.js';
import { play as sound } from '../sound.js';

const TICK = 60;
const SAVE_EVERY = 3;      // จำตำแหน่งคลิปทุกกี่วินาที
const HIDE_AFTER = 2500;   // คลิปเล่นนานเท่านี้ (มิลลิวินาที) แล้วปุ่มจางหาย

export function videoScreen(lesson, { next, session, go, demo=false, playerFactory=createPlayer }) {
  const { stops, durationSec: duration, xp } = lesson;
  const { clip } = session.state;
  const see = coachOf(lesson, session);
  // จุดหยุดที่ตอบครบแล้ว รวมที่ตอบไว้ก่อนปิดแอป
  const passed = new Set(stops.filter((s) => clip.passed.includes(s.id) || s.questions.every((q) => session.solved(q.id))).map((s) => s.id));
  // ข้อแรกที่ยังไม่ได้ตอบถูกของจุดหยุดนั้น
  const firstOpen = (stop) => Math.max(0, stop.questions.findIndex((q) => !session.solved(q.id)));
  let mode = 'loading';       // loading | watch | ask | replay
  let state = 'paused';
  let replay = null;          // { to, again }
  let timer = null;
  let hideTimer = null;

  /* ---------- หน้าจอ ---------- */
  const holder = h('div', { class: 'holder' });
  const shield = h('button', { type: 'button', class: 'shield', onclick: revealMenu });
  const badge = h('p', { class: 'replay-badge', hidden: true }, icon('back', 16), 'กำลังย้อนดู');
  const opening = h('div', { class: 'opening' }, biting(72), h('p', { role: 'status' }, 'กำลังเปิดคลิป…'));   // บังแค่ช่วงรอตัวเล่น แตะทะลุได้
  // Safari (iPhone/iPad) ไม่ให้คลิปมีเสียงเล่นเอง ถ้าเปิดแล้วยังไม่เล่น ขึ้นปุ่มบอกให้แตะ · ปุ่มนี้แตะทะลุถึงตัวคลิป (YouTube เล่นเมื่อแตะตัวคลิปเท่านั้น)
  const tapHint = h('div', { class: 'tap-start', hidden: true, 'aria-hidden': 'true' }, h('span', {}, icon('play', 34)), h('p', {}, L('แตะเพื่อเริ่มคลิป', 'Tap to start')));
  let hintTimer = 0;
  const stage = h('div', { class: 'stage', style: `background-image:url(${lesson.covers.tall})` }, holder, shield, badge, opening, tapHint);

  const fill = h('div', { class: 'fill' });
  const marks = stops.map((s) => h('i', { style: `left:${(s.at / duration) * 100}%` }));
  const time = h('span', { class: 'num time' }, `0:00 / ${clock(duration)}`);
  const playBtn = h('button', { type: 'button', class: 'icon-btn', onclick: toggle });
  const backBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'เริ่มคลิปใหม่', onclick: rewind }, icon('back', 20));
  const homeBtn = h('button',{type:'button',class:'icon-btn','aria-label':'กลับหน้าเป้าหมาย',onclick:()=>demo?location.assign('./preview.html'):go('goal')},icon('next',21));
  const titleBar=h('div',{class:'film-title'},homeBtn,h('div',{},h('small',{},'EP.'+lesson.ep),h('strong',{},lesson.title)));
  const sim=h('span',{class:'sim-label',hidden:!demo},'โหมดทดลอง • ภาพปกแทนคลิป');
  // ปุ่มความชัด (ครูสั่ง 20 ธ.ค. 2569): YouTube ไม่ให้สั่งความชัดตรง ๆ จึงปรับขนาดกรอบ แล้ว YouTube เลือกตามขนาด · 1080 = กรอบ 3 เท่า · 720 = กรอบ 2 เท่า · จำค่าไว้ในเครื่อง
  const QKEY = 'socdemo.quality';
  const qBtn = h('button', { type: 'button', class: 'q-btn' });
  const paintQ = () => { const low = localStorage.getItem(QKEY) === '720'; document.body.classList.toggle('q720', low); qBtn.textContent = low ? '720' : 'HD'; qBtn.setAttribute('aria-label', low ? 'ความชัด 720 ประหยัดเน็ต แตะเพื่อเปลี่ยนเป็น 1080' : 'ความชัด 1080 แตะเพื่อเปลี่ยนเป็น 720 ประหยัดเน็ต'); qBtn.classList.toggle('on', !low); };
  qBtn.onclick = () => { localStorage.setItem(QKEY, localStorage.getItem(QKEY) === '720' ? '1080' : '720'); paintQ(); };
  paintQ();
  const controls = h('div', { class: 'controls' }, playBtn, backBtn, qBtn, h('div', { class: 'track', 'aria-hidden': 'true' }, fill, marks), time);

  const idle = h('div', { class: 'card idle' },
    h('h1', {}, lesson.title),
    h('p', {}, `คลิปจะหยุดถามเอง ${stops.length} จุด ตรงจุดสีขาวบนแถบเวลา แตะที่คลิปเพื่อหยุดหรือเล่นต่อ`),
    h('p', { class: 'rotate' }, 'ถ้าใช้มือถือ หมุนเป็นแนวตั้งจะเห็นคลิปใหญ่ขึ้น'));
  const panel = h('div', { class: 'panel' }, idle);
  const root = h('section', { class: 'watch', 'aria-label': `คลิป ${lesson.title}` }, stage, panel, controls, titleBar, sim);

  /* ---------- ตัวเล่น ---------- */
  let player = null;
  let warming = false;
  const WARM = false;
  function start() {
    warming = false;
    state="paused";
    mode = 'loading';
    opening.hidden = false;
    player?.destroy();
    panel.replaceChildren(idle);
    root.classList.remove('asking');
    stage.inert=false;
    player = playerFactory(holder, lesson.source, clip.at, {
      ready() {
        const go = () => { opening.hidden = true; player.play(); clearTimeout(hintTimer); hintTimer = setTimeout(() => { if (mode === 'loading' && state !== 'playing') tapHint.hidden = false; }, 1200); };
        if (!WARM || !player.quality) return go();   // ปิดการอุ่นคลิป (ครูแจ้งว่ามีปัญหา 20 ธ.ค. 2569)
        // อุ่นคลิป: เล่นเงียบหลังหน้ารอ จนความชัดขึ้นถึงที่เลือก (ไม่เกิน 6 วินาที) แล้วย้อนไปจุดเริ่ม เปิดเสียง เล่นจริง
        const want = document.body.classList.contains('q720') ? ['hd720', 'hd1080', 'highres'] : ['hd1080', 'highres'];
        const say = opening.querySelector('p'); if (say) say.textContent = 'กำลังเตรียมคลิปความชัดสูง…';
        warming = true; player.mute(true); player.play();
        const began = performance.now();
        const check = setInterval(() => {
          if (!warming) return clearInterval(check);
          // ต้องเล่นเงียบจริงอย่างน้อย 2.5 วินาที และความชัดถึงที่เลือก หรือรอครบ 6 วินาที (เน็ตช้า)
          const warmed = player.time() - clip.at >= 2.5 && want.includes(player.quality());
          if (!warmed && performance.now() - began < 6000) return;
          clearInterval(check); player.pause(); player.seek(clip.at); player.mute(false);
          setTimeout(() => { warming = false; if (say) say.textContent = 'กำลังเปิดคลิป…'; go(); }, 250);
        }, 250);
      },
      state(s) {
        if (warming) return;   // ระหว่างอุ่นคลิป ไม่นับเป็นการเล่นจริง
        state = s;
        if (s === 'playing') { clearTimeout(hintTimer); tapHint.hidden = true; }
        if (mode === 'loading' && s === 'playing') { mode = 'watch'; session.log(clip.at > 1 ? 'clip_resume' : 'clip_start', { t: clip.at }); }
        // คลิปเริ่มเล่นเองระหว่างถาม (เช่น YouTube ตอบช้า) ให้หยุดไว้
        if (mode === 'ask' && s === 'playing') player.pause();
        if (s === 'ended' && mode !== 'ask') onEnded();
        paint();
      },
      error: showError,
    });
    paint();
  }

  let quiet=false;
  function setQuiet(value){
    quiet=value;
    for(const node of [controls,titleBar])node.classList.toggle('quiet',quiet);
  }
  function revealMenu(){
    if(quiet){paint();return}
    toggle();
  }
  function toggle() {
    if (mode === 'ask' || mode === 'loading') return;
    if (state === 'playing') { player.pause(); session.log('pause', { t: now() }); } else player.play();
  }

  function rewind() {
    if (mode !== 'watch' && mode !== 'replay') return;
    const from = now();
    const floor = mode === 'replay' ? replay.from : 0;
    player.seek(floor);
    player.play();
    session.log('rewind', { t: from, to: floor });
  }

  const now = () => Math.round(player.time() * 10) / 10;

  function tick() {
    if (!player || mode === 'loading') return;
    const t = player.time();
    if (mode === 'watch' && state === 'playing') {
      const stop = stops.find((s) => !passed.has(s.id));
      if (stop && t >= stop.at) ask(stop, firstOpen(stop));
      else if (!stop && t >= duration) return finish();   // จบตาม durationSec แม้ไฟล์จะยาวกว่า
      else if (Math.abs(t - clip.at) >= SAVE_EVERY) { clip.at = Math.round(t * 10) / 10; session.keep(); }
    } else if (mode === 'replay' && state === 'playing' && t >= replay.to) {
      endReplay();
    }
    fill.style.width = `${Math.min(100, (t / duration) * 100)}%`;
    time.textContent = `${clock(t)} / ${clock(duration)}`;
  }

  function onEnded() {
    if (mode === 'replay') return endReplay();
    const stop = stops.find((s) => !passed.has(s.id));
    if (stop) ask(stop, firstOpen(stop)); else finish();
  }

  // ครูทดลอง: ระหว่างดูให้กระโดดไปก่อนจุดหยุดถัดไป 2 วินาที ระหว่างถามให้ผ่านข้อนั้นโดยไม่บันทึกคำตอบ
  function skip() {
    if (mode === 'loading' || !player) return;
    const stop = stops.find((s) => !passed.has(s.id));
    if (mode === 'ask' && stop) return leave(stop);
    if (mode === 'ask' || !stop) return finish();
    replay = null;
    mode = 'watch';
    player.seek(Math.max(now(), stop.at - 2));
    player.play();
    paint();
  }

  function leave(stop) {
    passed.add(stop.id);
    clip.passed = [...passed];
    clip.at = stop.resumeAt ?? stop.at;
    session.keep();
    if (stop.resumeAt == null) return finish();
    mode = 'watch';
    closePanel();
    player.seek(stop.resumeAt);
    player.play();
    paint();
  }

  function finish() {
    mode = 'done';
    session.log('clip_done');
    next();
  }

  /* ---------- ถามคำถาม ---------- */
  function setPanel(...nodes) {
    const submit=nodes.pop();
    const scroll=h('div',{class:'focus-copy'},...nodes);
    const sheet=h('div',{class:'focus-sheet'},scroll,submit);
    panel.replaceChildren(sheet);
    sheet.classList.toggle('dense',scroll.scrollHeight>scroll.clientHeight);
    panel.querySelector('[data-focus]')?.focus({ preventScroll: true });
  }

  function ask(stop, i) {
    mode = 'ask';
    clip.at = stop.at;
    session.keep();
    player.pause();
    // เก็บภาพให้ตรงจุดหยุดเสมอ แม้ YouTube หยุดช้าไปเล็กน้อยหรือเพิ่งย้อนดูมา
    player.seek(stop.at);
    root.classList.add('asking');
    stage.inert=true;
    const q = stop.questions[i];
    if (stop.type === 'write') { writing(stop, q); return paint(); }
    const predict = stop.type === 'predict';
    const many = stop.questions.length > 1;
    const shownAt = performance.now();
    const think = thinkTimer();

    const pick = (opt) => {
      const n = session.attempts(q.id) + 1;
      const correct = predict ? null : opt.id === q.answer;
      const took = think.answer();
      session.log('answer', { q: q.id, kind: stop.type, choice: opt.id, correct, attempt: n, ms: Math.round(performance.now() - shownAt), ...took });
      if (correct === false) wrong(stop, i, opt, n);
      else right(stop, i, opt, n);
      see({ q: q.id, form: stop.type, correct, fast: took.fast }, panel);
    };

    let selected=null;
    const submit=h('button',{type:'button',class:'btn',disabled:true,onclick:()=>{
      if(!selected||submit.disabled)return;
      submit.disabled=true;pick(selected)
    }},predict?'ยืนยันคำทาย':'ส่งคำตอบ');
    const options=q.options.map((o,index)=>h('button',{type:'button',class:'opt','aria-pressed':'false',onclick:()=>{
      selected=o;submit.disabled=false;
      options.forEach((button,j)=>button.setAttribute('aria-pressed',String(index===j)));
    }},h('span',{class:'focus-letter','aria-hidden':'true'},'กขคงจฉชซ'[index]),h('span',{},o.text)));
    setPanel(
      h('p', { class: 'lbl' }, predict ? 'ลองทายดูก่อน' : 'เช็กความเข้าใจ', many && h('span', { class: 'count' }, `${i + 1}/${stop.questions.length}`)),
      i === 0 && stop.intro && h('p', { class: 'mut', style: 'white-space: pre-line' }, stop.intro),
      h('h2', { tabindex: '-1', 'data-focus': true }, q.prompt),
      h('div',{class:'opts'},options),submit);
    think.ready(q.prompt + q.options.map((o) => o.text).join(''));
    paint();
  }

  function right(stop, i, opt, n) {
    sound(stop.type === 'predict' ? 'note' : 'good');
    const q = stop.questions[i];
    const predict = stop.type === 'predict';
    const gain = session.award(q.id, predict ? xp.predict : n === 1 && !session.missed(q.id) ? xp.firstTry : xp.retry);
    const lastQ = i === stop.questions.length - 1;
    const go = () => {
      if (!lastQ) return ask(stop, i + 1);
      leave(stop);
    };
    const label = !lastQ ? 'ข้อถัดไป' : demo?'กลับเมนูทดลอง':stop.resumeAt == null ? 'ไปการ์ดสรุป' : 'ดูวิดีโอต่อ';
    feedback(panel, predict ? 'predict' : 'correct', predict ? q.after : q.explain,
      [[label, go]], gain, predict ? '' : opt.text);
  }

  // เขียนตอบด้วยคำของตัวเอง แล้วเทียบกับตัวอย่าง ไม่มีถูกผิด เก็บทั้งคำตอบแรกและคำตอบที่ยืนยัน
  function writing(stop, q, draft = '') {
    const shownAt = performance.now();
    const box = h('textarea', { rows: 3, maxlength: 300, 'aria-label': q.prompt, placeholder: q.placeholder });
    box.value = draft || `${q.starter} `;
    const tip = h('p', { class: 'mut', 'aria-live': 'polite' }, q.tip);
    const send = () => {
      const text = box.value.trim();
      if (text.replace(q.starter, '').trim().length < 6) { tip.textContent = q.short; box.focus(); return; }
      session.log('write', { q: q.id, text, ms: Math.round(performance.now() - shownAt) });
      compareWriting(stop, q, text);
    };
    setPanel(
      h('p', { class: 'lbl' }, 'เขียนตอบสั้น ๆ'),
      h('h2', { tabindex: '-1', 'data-focus': true }, q.prompt), box, tip,
      h('button', { type: 'button', class: 'btn', onclick: send }, 'ส่งคำอธิบาย'));
  }

  function compareWriting(stop, q, text) {
    const confirm = () => {
      session.log('answer', { q: q.id, kind: 'write', choice: text, correct: null, attempt: session.attempts(q.id) + 1 });
      sound('good');
      session.award(q.id, xp.predict);
      leave(stop);
    };
    feedback(panel, 'write', 'แนวคำตอบ: ' + q.sample + '\n\n' + q.check,
      [['ยืนยันคำตอบ', confirm], ['แก้ไข', () => writing(stop, q, text)]],
      0, 'คำตอบของนักเรียน: ' + text);
  }

  function wrong(stop, i, opt, n) {
    sound('bad');
    const q = stop.questions[i];
    const fix = opt.onWrong ?? q.onWrong;   // กำหนดแยกรายตัวเลือกได้
    const again = () => ask(stop, i);
    const canReplay = fix.mode === 'replay';
    const rewind = () => {
      mode = 'replay';
      replay = { from: fix.from, to: fix.to, again };
      session.log('replay', { q: q.id, from: fix.from, to: fix.to });
      closePanel();
      player.seek(fix.from);
      player.play();
      paint();
    };
    const actions = [];
    if (canReplay) actions.push(['ย้อนดูช่วงนี้ ' + Math.round(fix.to - fix.from) + ' วินาที', rewind]);
    if (!canReplay || n > 1) actions.push(['ลองตอบอีกครั้ง', again]);
    feedback(panel, 'wrong', fix.hint, actions, 0, 'ที่เลือก: ' + opt.text);
  }

  function endReplay() {
    const { again } = replay;
    replay = null;
    again();
  }

  function closePanel() {
    root.classList.remove('asking');
    stage.inert=false;
    panel.replaceChildren(idle);
  }

  function showError(err) {
    console.error(err);
    session.log('clip_error', { message: err.message });
    opening.hidden = true;
    mode = 'ask';
    root.classList.add('asking');
    stage.inert=true;
    setPanel(
      h('h2', { tabindex: '-1', 'data-focus': true }, 'เปิดคลิปไม่ได้'),
      h('p', {}, 'ลองเช็กอินเทอร์เน็ตแล้วกดลองใหม่ ถ้ายังไม่ได้ ให้แจ้งครู'),
      h('button',{type:'button',class:'plain',onclick:()=>go('goal')},'กลับหน้าเป้าหมาย'),h('button', { type: 'button', class: 'btn', onclick: start }, 'ลองใหม่'));
    paint();
  }

  /* ---------- วาดสถานะ ---------- */
  function paint() {
    const playing = state === 'playing' || state === 'buffering';
    if (state === 'playing') stage.style.backgroundImage = 'none';   // ภาพปกใช้แค่ตอนรอ ไม่งั้นโผล่เป็นเส้นใต้คลิป
    playBtn.replaceChildren(icon(playing ? 'pause' : 'play', 22));
    playBtn.setAttribute('aria-label', playing ? 'หยุดคลิปชั่วคราว' : 'เล่นคลิป');
    playBtn.disabled = backBtn.disabled = mode === 'ask' || mode === 'loading';
    shield.setAttribute('aria-label', playing ? 'หยุดคลิปชั่วคราว' : 'เล่นคลิป');
    // ก่อนคลิปเริ่มเล่น ต้องให้นิ้วแตะถึง YouTube ได้ เพราะมือถือบางรุ่นไม่ยอมให้คลิปเริ่มเอง
    shield.hidden = mode === 'loading';
    shield.classList.toggle('paused', !playing && (mode === 'watch' || mode === 'replay'));
    shield.replaceChildren(h('span', {}, icon('play', 34)));
    controls.hidden = mode === 'ask' || mode === 'loading';
    clearTimeout(hideTimer);
    titleBar.hidden=mode==='ask';setQuiet(false);
    if (playing && mode!=='ask') hideTimer = setTimeout(() => setQuiet(true), HIDE_AFTER);
    badge.hidden = mode !== 'replay';
    backBtn.setAttribute('aria-label', mode==='replay'?'เริ่มช่วงทบทวนใหม่':'เริ่มคลิปใหม่');
    const active=stops.findIndex(s=>!passed.has(s.id));
    marks.forEach((m,i)=>{m.classList.toggle('done',passed.has(stops[i].id));m.classList.toggle('active',i===active)});
  }

  const onHide = () => { if (document.hidden && state === 'playing') player.pause(); };
  document.addEventListener('visibilitychange', onHide);
  timer = setInterval(tick, TICK);

  return {
    el: root,
    skip: ['ไปคำถามถัดไป', skip],
    // YouTube ต้องการให้กล่องอยู่บนหน้าจอก่อน · ถ้าตอบครบทุกจุดและไม่มีช่วงสรุปต่อ ให้ไปขั้นถัดไปเลย
    mounted: () => (passed.size === stops.length && stops.at(-1).resumeAt == null ? finish() : start()),
    destroy() {
      clearInterval(timer);
      clearTimeout(hideTimer);
      document.removeEventListener('visibilitychange', onHide);
      player?.destroy();
    },
  };
}
