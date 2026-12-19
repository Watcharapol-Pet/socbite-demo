// ปุ่มปิดเปิดเสียงบนหัวหน้าจอ ใช้ร่วมกันทั้งหน้าเข้าสู่ระบบและแดชบอร์ดครู
import { h, icon } from './ui.js';
import { L } from './lang.js';
import { onSoundChange, soundOn, toggleSound } from './sound.js';

export function soundButton() {
  const btn = h('button', { type: 'button', class: 'icon-btn sound-btn', onclick: toggleSound });
  const paint = () => {
    btn.replaceChildren(icon(soundOn() ? 'sound' : 'mute', 21));
    btn.classList.toggle('on', soundOn());   // เปิดเสียง = มีแสง
    btn.setAttribute('aria-label', soundOn() ? L('ปิดเสียงทั้งหมด', 'Mute') : L('เปิดเสียง', 'Unmute'));
  };
  const off = onSoundChange(() => (btn.isConnected ? paint() : off()));
  paint();
  return btn;
}
