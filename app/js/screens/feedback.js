import { h, icon } from '../ui.js';
import { soundOn, toggleSound } from '../sound.js';

const variants = {
  correct: [0, 'ถูกต้องครับ!'],
  wrong: [1, 'ลองคิดอีกครั้งนะครับ'],
  predict: [2, 'ลองเก็บคำตอบนี้ไว้'],
  explain: [3, 'ครูขออธิบายเพิ่มเติม'],
  write: [4, 'ทำได้ดีครับ'],
  slow: [3, 'หยุดก่อน อ่านให้จบ'],
  rush: [1, 'ยังรีบอยู่นะครับ'],
  stuck: [1, 'ข้อนี้ยาก ดูการ์ดช่วยได้'],
  complete: [4, 'ยอดเยี่ยมมากครับ!'],
};

// The caller owns grading, attempts, playback and navigation.
export function feedback(host, kind, message, actions, gain = 0, detail = '', hold = 0) {   // hold = รออ่านกี่วินาทีก่อนกดต่อได้
  if (!host.isConnected) return;
  const [face, title] = variants[kind];
  const mute = h('button', { type: 'button', class: 'tf-sound', onclick: () => {
    toggleSound();
    paint();
  } });
  function paint() {
    mute.replaceChildren(icon(soundOn() ? 'sound' : 'mute', 22));
    mute.setAttribute('aria-label', soundOn() ? 'ปิดเสียงทั้งหมด' : 'เปิดเสียง');
    mute.setAttribute('aria-pressed', String(!soundOn()));
  }
  paint();
  const portrait = h("img", { class:"portrait", src:"assets/feedback/"+face+".webp", alt:"ครูเอฟ", width:92,height:92 });
  const body = h("div", {class:"tf-body",tabindex:"0",autofocus:true},
    h('h2', {}, title), h('small', {}, 'ข้อความจากครู'),
    detail && h('p', { class: 'tf-detail' }, detail),
    h('p', {}, message),
    gain > 0 && h('strong', {}, '+' + gain + ' XP'));
  const modal = h('dialog', { class: 'tf-v5 tf-' + kind, 'aria-label': title },
    portrait, mute, body, h('div', { class: 'tf-actions' }, actions.map(([label, run], i) =>
      h('button', { type: 'button', class: i ? 'btn2' : 'btn', onclick: () => {
        if (!modal.open) return;
        modal.close();
        modal.remove();
        run();
      } }, label))));
  modal.addEventListener('cancel', e => e.preventDefault());
  host.append(modal);
  modal.showModal();
  body.scrollTop = 0;
  if (hold) {
    const bs = [...modal.querySelectorAll('.tf-actions button')];
    const names = bs.map((b) => b.textContent);
    const count = (n) => {
      bs.forEach((b, i) => { b.disabled = n > 0; b.textContent = n > 0 && i === bs.length - 1 ? `${names[i]} (${n})` : names[i]; });
      if (n > 0) setTimeout(count, 1000, n - 1);
    };
    count(hold);
  }
}
