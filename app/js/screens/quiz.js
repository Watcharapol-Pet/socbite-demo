import { feedback } from './feedback.js';
import { h, icon, art, scene } from '../ui.js';
import { mark, shake, shuffle, writeThen } from './quiz-kit.js';
import { number, order, pick, role, spot } from './quiz-more.js';
import { rapid, recall } from './quiz-recall.js';
import { flow } from './quiz-flow.js';
import { moneyChart, showThen } from './quiz-chart.js';
import { timer } from '../timing.js';
import { coachOf } from '../coach.js';
import { music, musicOn, onSoundChange, play, toggleMusic } from '../sound.js';

const MAX_TRIES = 2;   // ข้อเลือกตอบ: ผิดครบเท่านี้แล้วเฉลย

// แต่ละแบบรับ (ข้อ, api) แล้วคืนกล่องคำตอบ
// api.record(choice, correct) บันทึกการตอบ · api.ready(ข้อความ) โจทย์ย่อยใหม่ขึ้นแล้ว เริ่มจับเวลาคิด · api.hint(ข้อความ) บอกใบ้ · api.done({ correct, clean }) จบข้อ
const TYPES = { choice, truefalse, match, sort, fill, tiers, order, number, spot, pick, role, recall, rapid, flow };
const LABELS = { choice: 'เลือกตอบ', truefalse: 'ถูกหรือผิด', match: 'จับคู่', sort: 'แยกลงกล่อง', fill: 'เติมคำ', tiers: 'วิเคราะห์ข่าว', order: 'เรียงลำดับ', number: 'คิดเลข', spot: 'แตะบนภาพ', pick: 'เลือกภาพ', role: 'สวมบทบาท', recall: 'เปิดคู่ความจำ', rapid: 'ตอบไว', flow: 'เกมย้ายเงิน' };
// หัวข้อความตอนทำครบแต่มีผิดระหว่างทาง


function choice(q, api) {
  let wrongs = 0;
  const buttons = new Map();
  const pick = (opt) => {
    const correct = opt.id === q.answer;
    api.record(opt.id, correct);
    const btn = buttons.get(opt.id);
    if (!correct) {
      wrongs += 1;
      mark(btn, 'no');
      btn.disabled = true;
      if (wrongs < MAX_TRIES) return api.hint(opt.feedback ?? 'ยังไม่ใช่ ลองเลือกอีกครั้ง');
    }
    buttons.forEach((b) => { b.disabled = true; });
    mark(buttons.get(q.answer), 'ok');
    api.done({ correct, clean: wrongs === 0 });
  };
  return h('div', { class: 'opts' }, shuffle(q.options).map((o) => {
    const b = h('button', { type: 'button', class: 'opt', onclick: () => pick(o) }, o.text);
    buttons.set(o.id, b);
    return b;
  }));
}

function truefalse(q, api) {
  const make = (value, text) => h('button', { type: 'button', class: 'opt', onclick: () => pick(value) }, text);
  const yes = make(true, 'ถูก');
  const no = make(false, 'ผิด');
  function pick(value) {
    const correct = value === q.answer;
    api.record(value, correct);
    yes.disabled = no.disabled = true;
    if (!correct) mark(value ? yes : no, 'no');
    mark(q.answer ? yes : no, 'ok');
    api.done({ correct, clean: correct });
  }
  return h('div', { class: 'opts two big' }, yes, no);
}

function match(q, api) {
  let held = null;      // { side, id }
  let wrongs = 0;
  let found = 0;
  const cells = { left: new Map(), right: new Map() };

  const tap = (side, id) => {
    if (!held || held.side === side) {
      const same = held?.id === id;
      held = same ? null : { side, id };
      return paint();
    }
    const left = side === 'left' ? id : held.id;
    const right = side === 'right' ? id : held.id;
    const correct = left === right;
    held = null;
    api.record(`${left}-${right}`, correct);
    const pair = [cells.left.get(left), cells.right.get(right)];
    if (correct) {
      found += 1;
      pair.forEach((c) => { mark(c, 'ok'); c.disabled = true; c.prepend(h('span', { class: 'num tag' }, found)); });
      const badge = q.pairs.find((p) => p.id === left).icon;
      if (badge) pair[0].append(h('img', { class: 'badge', src: art(badge), alt: '' }));
      if (found === q.pairs.length) api.done({ correct: true, clean: wrongs === 0 });
      else api.hint('');
    } else {
      wrongs += 1;
      pair.forEach(shake);
      api.hint(q.pairs.find((p) => p.id === left).hint ?? q.hint);
    }
    paint();
  };

  const paint = () => ['left', 'right'].forEach((side) => cells[side].forEach((c, id) =>
    c.setAttribute('aria-pressed', held?.side === side && held.id === id)));

  const cell = (side, p, ...inside) => {
    const c = h('button', { type: 'button', class: side === 'left' ? 'opt pic' : 'opt', onclick: () => tap(side, p.id) }, ...inside);
    cells[side].set(p.id, c);
    return c;
  };
  const box = h('div', { class: 'match' },
    h('div', { class: 'grid4' }, shuffle(q.pairs).map((p) => cell('left', p,
      p.image && h('img', { src: scene(p.image), alt: '', width: 540, height: 360 }), h('span', {}, p.left)))),
    h('p', { class: 'mut' }, q.middle),
    h('div', { class: 'grid4' }, shuffle(q.pairs).map((p) => cell('right', p, p.right))));
  paint();
  return box;
}

// แยกลงกล่อง: ขึ้นทีละภาพ แตะกล่องที่ตรง ผิดได้จนกว่าจะถูก ภาพที่ถูกแล้วไปอยู่ในกล่อง
function sort(q, api) {
  const items = shuffle(q.items);
  let at = 0;
  let wrongs = 0;
  const slot = h('div', { class: 'slot' });
  const left = h('p', { class: 'mut left', 'aria-live': 'polite' });
  const boxes = new Map(q.boxes.map((b) => {
    const pile = h('span', { class: 'pile' });
    const el = h('button', { type: 'button', class: 'opt box', onclick: () => drop(b.id) },
      h('img', { src: art(b.icon), alt: '', width: 56, height: 56 }), h('span', {}, b.title), pile);
    return [b.id, { el, pile }];
  }));

  function deal() {
    const it = items[at];
    left.textContent = `ภาพที่ ${at + 1} จาก ${items.length}`;
    slot.replaceChildren(h('figure', { class: 'card deal' },
      h('img', { src: scene(it.image), alt: '', width: 720, height: 480 }), h('figcaption', {}, it.text)));
    if (at > 0) requestAnimationFrame(keepBoxesInView);
  }

  // จอเตี้ยมาก (เช่น 320×568) ภาพเต็มใบทำให้กล่องหลุดจอ: เลื่อนให้เห็นทั้งภาพและกล่อง ไม่ต้องเลื่อนเองทุกภาพ
  function keepBoxesInView() {
    const row = slot.parentElement?.querySelector('.boxes');
    if (!row) return;
    const over = row.getBoundingClientRect().bottom + 8 - innerHeight;
    const room = slot.getBoundingClientRect().top - 8;
    if (over > 0 && room > 0) scrollBy({ top: Math.min(over, room), behavior: 'smooth' });
  }

  function drop(id) {
    const it = items[at];
    const { el, pile } = boxes.get(id);
    const correct = id === it.box;
    api.record(`${it.id}-${id}`, correct);
    if (!correct) {
      wrongs += 1;
      shake(el);
      return api.hint(it.hint);
    }
    pile.append(h('img', { src: scene(it.image), alt: it.text, width: 48, height: 32 }));
    at += 1;
    if (at < items.length) { api.hint(''); return deal(); }
    boxes.forEach((b) => { b.el.disabled = true; });
    slot.remove();
    left.textContent = 'แยกครบทุกภาพแล้ว';
    api.done({ correct: true, clean: wrongs === 0 });
  }

  items.forEach((it) => { new Image().src = scene(it.image); });
  deal();
  return h('div', { class: 'sort' }, slot, h('div', { class: 'boxes' }, [...boxes.values()].map((b) => b.el)), left);
}

// เติมคำ: ใน text ใส่คำตอบไว้ใน [ ] เติมทีละช่องจากซ้ายไปขวา ผิดได้จนกว่าจะถูก
function fill(q, api) {
  const parts = q.text.split(/\[(.+?)\]/);
  const answers = parts.filter((_, i) => i % 2);
  const blanks = answers.map((_, i) => h('span', { class: 'blank' }, h('span', { class: 'sr' }, `ช่องที่ ${i + 1}`)));
  let at = 0;
  let wrongs = 0;

  const aim = () => blanks.forEach((b, i) => b.classList.toggle('now', i === at));
  const pick = (word, btn) => {
    const correct = word === answers[at];
    api.record(`${at + 1}-${word}`, correct);
    if (!correct) {
      wrongs += 1;
      shake(btn);
      return api.hint(q.hints[at]);
    }
    blanks[at].textContent = word;
    blanks[at].classList.add('full');
    btn.disabled = true;
    btn.classList.add('used');
    at += 1;
    aim();
    if (at < answers.length) return api.hint('');
    bank.remove();
    api.done({ correct: true, clean: wrongs === 0 });
  };

  const bank = h('div', { class: 'bank' }, shuffle([...answers, ...q.decoys]).map((w) => {
    const b = h('button', { type: 'button', class: 'opt', onclick: () => pick(w, b) }, w);
    return b;
  }));
  aim();
  return h('div', { class: 'fill' },
    h('p', { class: 'card gaps' }, parts.map((t, i) => (i % 2 ? blanks[(i - 1) / 2] : t))), bank);
}

// ตอบสองชั้น: อ่านข่าว ตอบข้อสรุปก่อน แล้วเลือกเหตุผล ข้อที่ตอบถูกแล้วย่อไว้ให้เห็น
function tiers(q, api) {
  let wrongs = 0;
  const box = h('div', { class: 'tiers' }, h('blockquote', { class: 'card news' }, h('b', {}, q.tag ?? 'ข่าวสมมติ'), q.news), moneyChart(q.data) ?? '');

  function step(n) {
    const s = q.steps[n];
    const pick = (o, btn) => {
      const correct = o.id === s.answer;
      api.record(`${n + 1}-${o.id}`, correct);
      if (!correct) {
        wrongs += 1;
        mark(btn, 'no');
        btn.disabled = true;
        return api.hint(o.feedback);
      }
      const solved = h('p', { class: 'solved' }, icon('check', 22), h('span', {}, s.prompt, ' ', h('b', {}, o.text)));
      if (n + 1 === q.steps.length) {
        part.replaceChildren(solved);
        return writeThen(part, q.write, api, () => showThen(part, s.reveal, () => api.done({ correct: true, clean: wrongs === 0 })));
      }
      part.replaceChildren(solved, moneyChart(s.reveal) ?? '');
      api.hint('');
      step(n + 1);
    };
    const part = h('div', { class: 'tier' },
      h('h2', {}, h('span', { class: 'num' }, n + (q.numFrom ?? 1)), s.prompt),
      h('div', { class: 'opts' }, shuffle(s.options).map((o) => {
        const b = h('button', { type: 'button', class: 'opt', onclick: () => pick(o, b) }, o.text);
        return b;
      })));
    box.append(part);
    if (n > 0) api.ready(part.textContent);
  }

  step(0);
  return box;
}

// ใช้ร่วมกับหน้าทบทวนก่อนเรียน (screens/recap.js)
export const answerBox = (q, api) => TYPES[q.type](q, api);
export const howTo = (q) => q.how ?? HOW[q.type];

const HOW = { fill: 'แตะคำที่ใช่ เพื่อเติมช่องที่ขึ้นกรอบเขียว', sort: 'ดูภาพ แล้วแตะกล่องที่ตรงกัน', match: 'แตะภาพ แล้วแตะคำที่ตรงกัน', order: 'แตะทีละข้อ จากสิ่งที่เกิดก่อนไปหลัง', pick: 'แตะภาพที่ตรงกับคำถาม', recall: 'เปิดทีละสองใบ หาชื่อกับความหมายที่เป็นคู่กัน', rapid: 'อ่านให้จบ แล้วแตะคำตอบ ใบที่ผิดจะวนกลับมาถามใหม่', flow: 'เลือกเครื่องมือ แล้วดูเงินวิ่ง พาเข็มไปที่ "พอดี"' };

export function quizScreen(lesson, { next, session }) {
  const { quiz, xp } = lesson;
  const see = coachOf(lesson, session);
  const root = h('section', { class: 'quiz' });
  const musicBtn = h('button', { type: 'button', class: 'icon-btn music', onclick: toggleMusic }, icon('music', 18));
  const paintMusic = () => {
    musicBtn.classList.toggle('off', !musicOn());
    musicBtn.setAttribute('aria-label', musicOn() ? 'ปิดเพลง' : 'เปิดเพลง');
  };
  const unwatch = onSoundChange(paintMusic);
  paintMusic();
  let at = 0;

  function skip() {
    session.state.quizAt = at + 1;
    session.state.quizNext = quiz[at + 1]?.id ?? null;
    session.keep();
    if (at + 1 < quiz.length) showQuestion(at + 1); else next();
  }

  function showQuestion(i) {
    at = i;
    const q = quiz[i];
    const shownAt = performance.now();
    const nx = quiz[i + 1];   // โหลดภาพข้อถัดไปไว้ก่อน ข้อถัดไปขึ้นทันที ไม่กระโดด
    [nx?.image, ...(nx?.steps ?? []).map((t) => t.image), ...(nx?.items ?? []).map((t) => t.image), ...(nx?.pairs ?? []).map((t) => t.image)]
      .filter((x) => typeof x === 'string').forEach((x) => { new Image().src = scene(x); });
    const clock = timer();
    let wrongs = 0;
    let tries = session.attempts(q.id);
    const missed = session.missed(q.id);
    const foot = h('div', { class: 'foot', 'aria-live': 'polite' });

    const api = {
      record(choiceId, correct) {
        tries += 1;
        if (correct === false) wrongs += 1;
        const took = clock.answer();
        session.log('answer', { q: q.id, kind: 'quiz', form: q.type, choice: choiceId, correct, attempt: tries, ms: Math.round(performance.now() - shownAt), ...took });
        see({ q: q.id, form: q.type, correct, fast: took.fast, wrongs }, root, true);
      },
      ready: (text) => clock.ready(text),
      write(text) {   // เขียนเหตุผลในควิซ ไม่มีถูกผิด
        session.log('write', { q: q.id, text, ms: Math.round(performance.now() - shownAt) });
        session.log('answer', { q: q.id, kind: 'write', choice: text, correct: null, attempt: tries + 1 });   // แบบเดียวกับเขียนตอบในคลิป
      },
      sound: (good) => play(good ? 'note' : 'bad'),
      hint(text) {
        play(text ? 'bad' : 'note');
        if (text) feedback(foot, 'wrong', text, [['ลองตอบอีกครั้ง', () => {}]]);
      },
      done({ correct, clean }) {
        play(correct ? 'good' : 'bad');
        clean = clean && !missed;
        const gain = correct ? session.award(q.id, clean ? xp.firstTry : xp.retry) : 0;
        session.state.quizAt = i + 1;
        session.state.quizNext = quiz[i + 1]?.id ?? null;
        session.log('quiz_done', { q: q.id, form: q.type, correct, clean, tries, wrongs, ms: Math.round(performance.now() - shownAt) });
        const last = i === quiz.length - 1;
        const advance = () => {
          if (!last) return showQuestion(i + 1);
          feedback(foot, 'complete', 'คุณทำควิซครบแล้ว ประเมินความมั่นใจเพื่อรับเหรียญกันครับ',
            [['ไปประเมินความมั่นใจ', next]]);
        };
        const answer = correct ? null : q.type === 'truefalse' ? (q.answer ? 'ถูก' : 'ผิด')
          : q.options?.find(o => o.id === q.answer)?.text;
        feedback(foot, correct ? 'correct' : 'explain', q.explain,
          [[last ? 'เรียนต่อ' : 'ข้อถัดไป', advance]], gain, !correct && answer ? 'เฉลย: ' + answer : '');
      },
    };

    const title = h('h1', { tabindex: '-1' }, q.prompt);
    root.className = `quiz is-${q.type}`;
    root.replaceChildren(
      h('div', { class: 'ask' },
        h('div', { class: 'quiz-head' }, h('p', { class: 'lbl' }, `ควิซฝึก · ${q.label ?? LABELS[q.type]}`), h('p', { class: 'mut' }, `ข้อ ${i + 1}/${quiz.length} · ไม่นับคะแนน`), musicBtn),
        title,
        (q.how ?? HOW[q.type]) && h('p', { class: 'mut' }, q.how ?? HOW[q.type]),
        q.image && h('img', { class: 'scene', src: scene(q.image), alt: q.imageAlt ?? '', width: 1080, height: 540 })),
      h('div', { class: 'reply' }, TYPES[q.type](q, api), foot));
    clock.ready(root.querySelector('h1').textContent + root.querySelector('.reply').textContent);
    scrollTo(0, 0);
    if (i > 0) title.focus({ preventScroll: true });
  }

  // กลับมาทำต่อ: ใช้รหัสข้อถัดไปก่อน (ลำดับข้อในบทอาจเปลี่ยนเมื่อปรับเนื้อหา) ไม่มีจึงใช้เลขลำดับเดิม
  const byId = quiz.findIndex((q) => q.id === session.state.quizNext);
  showQuestion(byId >= 0 ? byId : session.state.quizAt < quiz.length ? session.state.quizAt : 0);
  return {
    el: root,
    skip: ['ข้ามข้อนี้', skip],
    mounted: () => music('quiz'),
    destroy() { music(''); unwatch(); },
  };
}
