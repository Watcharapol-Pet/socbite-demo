import { flush } from '../sync.js';
import { h, icon, art, scene, coins } from '../ui.js';
import { maxXp, scoredCount } from '../content.js';
import { play } from '../sound.js';
import { judge } from '../habit.js';

const confidenceLevels = ['ยังไม่มั่นใจ', 'มั่นใจเล็กน้อย', 'มั่นใจปานกลาง', 'มั่นใจ', 'มั่นใจมาก'];

export function finishScreen(lesson, { session, go, restart }) {
  const { confidence, medal, xp } = lesson;
  const root = h('section', { class: 'finish' });
  const swap = (...nodes) => { root.replaceChildren(...nodes); scrollTo(0, 0); };

  /* ---------- ประเมินความมั่นใจ ---------- */
  function rate() {
    root.classList.add('finish-assess');
    let level = null;
    const shownAt = performance.now();
    const face = h('img', { class: 'face', src: scene('face-3'), alt: '', width: 300, height: 300 });
    const note = h('p', { class: 'reply-note', 'aria-live': 'polite' }, 'แตะตัวเลขที่ตรงกับตัวเองที่สุด');
    const status = h('p', { class: 'confidence-title', 'data-selected': 'false', role: 'status' }, 'เลือกระดับความมั่นใจ');
    const done = h('button', { type: 'button', class: 'btn', disabled: true, onclick: submit }, 'รับเหรียญ');
    const buttons = [1, 2, 3, 4, 5].map((n) =>
      h('button', { type: 'button', class: 'num level', 'aria-pressed': 'false', 'aria-label': `ระดับ ${n} จาก 5`, onclick: () => pick(n) }, n));

    function pick(n) {
      level = n;
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n));
      face.src = scene(`face-${n}`);
      status.dataset.selected = 'true';
      status.textContent = confidenceLevels[n - 1];
      note.textContent = confidence.replies[n - 1];
      done.disabled = false;
    }
    function submit() {
      session.log('confidence', { level, ms: Math.round(performance.now() - shownAt) });
      session.finish(level);
      session.log('lesson_done', { xp: session.xp });
      flush();
      award(true);
      play('medal');
    }
    // โหลดหน้าตาไว้ก่อน แตะแล้วเปลี่ยนทันที
    [1, 2, 4, 5].forEach((n) => { new Image().src = scene(`face-${n}`); });

    swap(
      h('p', { class: 'lbl' }, 'ประเมินตัวเอง'),
      h('h1', {}, confidence.prompt),
      h('p', { class: 'mut' }, 'ตอบตามจริงได้เลย ไม่มีผลต่อคะแนนและ XP'),
      face, status,
      h('div', { class: 'scale', role: 'group', 'aria-label': 'ระดับความมั่นใจ' }, buttons),
      h('div', { class: 'ends mut', 'aria-hidden': 'true' }, h('span', {}, `1 ${confidence.low}`), h('span', {}, `5 ${confidence.high}`)),
      note,
      done);
  }

  /* ---------- เหรียญและสรุปผล ---------- */
  function award(fresh) {
    root.classList.remove('finish-assess');
    root.classList.add('finish-summary');
    const { state } = session;
    const first = Object.entries(state.xp).filter(([, n]) => n === xp.firstTry).length;
    const fact = (n, label) => h('li', {}, h('span', { class: 'num' }, n), label);
    const title = h('h1', { tabindex: '-1' }, medal.title);
    // เทียบความมั่นใจกับควิซของรอบนี้ ให้นักเรียนเห็นเองว่าประเมินตัวเองตรงไหม
    const tried = state.events.filter((e) => e.type === 'quiz_done' && e.round === state.round);
    const clean = tried.filter((e) => e.clean).length;
    const view = judge({ lv: state.confidence, n: tried.length, c: clean });
    const mirror = view === 'over' ? `มั่นใจ ${state.confidence}/5 แต่ทำได้แบบไม่ผิดเลย ${clean}/${tried.length} ข้อ ดูการ์ดก่อนไปต่อ`
      : view === 'under' ? `ไม่ผิดเลย ${clean}/${tried.length} ข้อ เก่งกว่าที่คิดนะครับ` : '';
    const unsure = view !== 'under' && (state.confidence <= 3 || view === 'over');
    const { nextEp } = lesson;
    // เตรียมคลิปถัดไปไว้ก่อน แตะแล้วขึ้นทันที ไม่มีแถบโหลดของเบราว์เซอร์
    if (nextEp && HTMLScriptElement.supports?.('speculationrules')) {
      const s = document.createElement('script'); s.type = 'speculationrules';
      s.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: [`?ep=${nextEp.ep}`], eagerness: 'immediate' }] });
      document.head.append(s);
    }
    // ปุ่มอยู่ที่เดิมทุกคลิป: การ์ด เรียนซ้ำ หน้าแรก แล้วคลิปต่อไปล่างสุด
    // ถ้าควรทวน ไม่ย้ายปุ่ม แต่เน้นปุ่มการ์ดให้เด่นแทน (คลิปสุดท้ายไม่มีคลิปต่อไป การ์ดลงไปอยู่ล่างสุด)
    const cardPrimary = !nextEp;
    const toNext = nextEp && h('button', { type: 'button', class: 'btn next', onclick: () => { location.search = `?ep=${nextEp.ep}`; } },
      h('span', { class: 'k' }, icon('play', 16), `คลิปต่อไป · EP.${nextEp.ep}`), h('span', { class: 't' }, nextEp.title));
    const toCard = h('button', { type: 'button', class: cardPrimary ? 'btn' : unsure ? 'btn2 hint' : 'btn2', onclick: () => go('card') }, icon('bookmark', 22), 'ดูการ์ดสรุป');
    swap(
      h('div', { class: fresh ? 'medal fresh' : 'medal' },
        h('img', { src: art('medal'), alt: 'เหรียญ', width: 210, height: 250 }),
        h('img', { class: 'core', src: art(medal.icon), alt: '', width: 120, height: 120 }),
        fresh && coins()),
      h('div', { class: 'won' },
        h('p', { class: 'lbl' }, 'ได้เหรียญแล้ว'),
        title,
        h('p', { class: 'mut' }, medal.text)),
      h('ul', { class: 'card results' },
        fact(`${session.xp}/${maxXp(lesson)}`, 'XP ที่ได้'),
        fact(`${first}/${scoredCount(lesson)}`, 'ข้อที่ถูกครั้งแรก'),
        fact(`${state.confidence}/5`, 'ความมั่นใจ')),
      h('div', { class: 'acts' },
        (mirror || unsure) && h('p', { class: mirror ? 'mirror' : 'mut' }, mirror || 'อยากมั่นใจขึ้น ลองอ่านการ์ดสรุปอีกครั้ง'),
        !cardPrimary && toCard,
        h('button', { type: 'button', class: 'btn2', onclick: restart }, icon('back', 22), 'เรียนซ้ำอีกรอบ'),
        h('a', { class: 'btn2', href: './' }, icon('home', 22), 'กลับหน้าแรก')),
      h('div', { class: 'finish-primary' }, cardPrimary ? toCard : toNext));
    if (fresh) title.focus({ preventScroll: true });
  }

  if (session.state.finished) award(false); else rate();
  return root;
}
