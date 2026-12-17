import {L} from '../lang.js';
// การ์ดโปรไฟล์ในหน้าฉัน: รูปปก รูปวงกลม (มีเมนูเล็กที่ตัวรูป เลือกแล้วบันทึกทันที) และแบบฟอร์มแก้ข้อความ
import { guestName } from '../teacher.js';
import { h, icon } from '../ui.js';
import { account } from '../account.js';
import { editProfile, LIMIT, mine } from '../me.js';
import { crop } from '../photo.js';
import { flush } from '../sync.js';
import { face } from '../who.js';

const COVER = { w: 900, h: 360 };   // สัดส่วน 5:2 เท่ากับแถบปกที่แสดงทุกขนาดจอ
const FACE = { w: 240, h: 240 };

export function profile() {
  const p = account()?.profile;
  const name = p?.name ?? guestName();
  // ชื่อกับนามสกุลแยกเป็นสองก้อน ชื่อยาวจึงตัดบรรทัดระหว่างกัน ไม่ตัดกลางคำ
  const full = () => [h('span', {}, name), p?.last && h('span', {}, p.last)].filter(Boolean);
  const long = Math.max(...[name, p?.last ?? ''].map((t) => t.replace(/[ัิ-ฺ็-๎]/g, '').length));
  const who = p ?? { room: L('ม.5/2','M.5/2'), sec: '2', no: '3', id: '90001' };   // ครูทดลองเห็นตัวอย่าง
  const banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  const round = h('span', { class: 'round' });
  const words = h('div', { class: 'words' });
  const wrong = h('p', { class: 'wrong', role: 'alert' });
  const note = h('p', { class: 'mut', role: 'status' });
  const form = h('form', { class: 'edit', hidden: true, novalidate: true, onsubmit: submit });
  const toggle = h('button', { type: 'button', class: 'pic-btn', 'aria-expanded': 'false', onclick: () => open(form.hidden) });

  const label = (yes) => toggle.replaceChildren(...(yes ? [L('ยกเลิก','Cancel')] : [icon('pencil', 17), L('แก้ไข','Edit')]));
  label(false);

  const save = (change) => { editProfile({ ...mine().edit, ...change }); flush(); paint(); };

  function paint() {
    const { edit } = mine();
    banner.replaceChildren(edit.cover ? h('img', { src: edit.cover, alt: '', decoding: 'sync' }) : h('div', { class: 'plain-cover' }));
    round.replaceChildren(face(edit, name, 'big'), h('i', { 'aria-hidden': 'true' }, icon('camera', 18)));
    const fact = (label, value) => h('div', {}, h('dt', {}, label), h('dd', { class: 'num' }, value));
    const reach = (mark, label, value) => h('li', { class: value ? null : 'none' }, icon(mark, 18), value ? [h('span', { class: 'sr' }, label), value] : L('ยังไม่ใส่'+label,label+' not set'));
    words.replaceChildren(...[h('h2', { class: edit.nick ? null : `name2${long > 18 ? ' xs' : long > 13 ? ' sm' : ''}` }, edit.nick || full()), h('p', { class: 'mut name2' }, p ? (edit.nick ? full() : '') : L('ทดลองใช้ · ข้อมูลด้านล่างเป็นตัวอย่าง','Preview · Sample information')),
      edit.bio && h('p', { class: 'bio' }, `“${edit.bio}”`),
      h('dl', {}, fact(L('ชั้น','Class'), who.room), fact(L('ตอน','Section'), who.sec || '–'), fact(L('เลขที่','No.'), who.no), fact(L('เลขประจำตัว','Student ID'), who.id)),
      h('ul', { class: 'reach' }, reach('phone', L('เบอร์โทร','Phone'), edit.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3')), reach('chat', L('ไอดีไลน์','LINE ID'), edit.line))].filter(Boolean));
  }

  // เมนูเล็กของรูปหนึ่งรูป (photo = รูปวงกลม, cover = รูปปก)
  function picker(key, label, inside, size, camera) {
    const pick = async (e) => {
      const [file] = e.target.files;
      e.target.value = '';
      if (!file) return;
      note.textContent = L('กำลังเปิดรูป…','Opening photo…');
      try {
        const pic = await crop(file, { size, max: LIMIT[key], round: key === 'photo', title: key === 'photo' ? L('จัดรูปโปรไฟล์','Crop profile picture') : L('จัดรูปปก','Crop cover') });
        if (pic) save({ [key]: pic });
        note.textContent = '';
      } catch { note.textContent = L('เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่น','Try another photo'); }
    };
    const file = (id, more) => h('input', { type: 'file', accept: 'image/*', id, class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: pick, ...more });
    const one = file(`p-${key}`);
    const two = camera && file(`p-${key}-cam`, { capture: 'user' });
    const menu = h('div', { class: 'menu', hidden: true });
    const btn = h('button', { type: 'button', class: `open${camera ? '' : ' pic-btn'}`, 'aria-label': label, 'aria-expanded': 'false', onclick: () => show(menu.hidden) }, inside);
    const box = h('div', { class: `picker at-${key}` }, btn, menu, one, two);
    const away = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.contains(e.target)) { show(false); if (e.type === 'keydown') btn.focus(); } };
    const item = (mark, text, go) => h('button', { type: 'button', onclick: () => { show(false); go(); } }, icon(mark, 20), text);
    function show(yes) {
      menu.hidden = !yes;
      btn.setAttribute('aria-expanded', yes);
      for (const type of ['pointerdown', 'keydown']) document[yes ? 'addEventListener' : 'removeEventListener'](type, away);
      if (!yes) return;
      menu.replaceChildren(...[item('picture', mine().edit[key] ? L('เปลี่ยนรูป','Change photo') : L('เลือกรูป','Choose photo'), () => one.click()), two && matchMedia('(pointer: coarse)').matches && item('camera', L('ถ่ายรูป','Take photo'), () => two.click()),
        mine().edit[key] && item('trash', L('เอารูปออก','Remove photo'), () => save({ [key]: '' })), h('p', {}, L('ใช้รูปสุภาพ ครูเห็นรูปนี้','Choose a suitable picture visible to your teacher'))].filter(Boolean));
    }
    return box;
  }

  function open(yes) {
    form.hidden = !yes;
    label(yes);
    toggle.setAttribute('aria-expanded', yes);
    if (!yes) return;
    const { edit } = mine();
    const field = (k, label, hint, more) => h('div', { class: 'field' }, h('label', { for: `p-${k}` }, label),
      h('input', { id: `p-${k}`, name: k, value: edit[k], maxlength: LIMIT[k], placeholder: hint, autocomplete: 'off', ...more }));
    form.replaceChildren(field('nick', L('ชื่อเล่น','Nickname'), L('เช่น ภูมิ','e.g. Phum')), field('bio', L('แนะนำตัวสั้น ๆ','Short bio'), L('เช่น ชอบเล่นบอล','e.g. I like football')), field('phone', L('เบอร์โทรที่ติดต่อได้','Phone number'), L('ตัวเลข 10 หลัก','10 digits'), { type: 'tel', inputmode: 'numeric', maxlength: 14 }), field('line', L('ไอดีไลน์','LINE ID'), L('ไม่ใส่ก็ได้','Optional')),
      h('p', { class: 'mut' }, L('มีแค่เธอกับครูที่เห็นเบอร์โทรและไอดีไลน์ · ชื่อจริง ชั้น ตอน และเลขที่ มาจากรายชื่อของครู แก้เองไม่ได้','Only you and your teacher see your contact details. Your teacher manages your name and class information.')),
      wrong, h('button', { type: 'submit', class: 'btn' }, L('บันทึก','Save')));
    wrong.textContent = '';
  }

  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.phone = data.phone.replace(/\D/g, '');
    if (data.phone && !/^0\d{8,9}$/.test(data.phone)) {
      wrong.textContent = L('เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9 หรือ 10 หลัก','Enter 9 or 10 digits starting with 0');
      form.elements.phone.focus();
      return;
    }
    save(data);
    open(false);
    toggle.focus();
  }

  paint();
  return h('section', { class: 'card profile' },
    h('div', { class: 'top-pic' }, banner, h('div', { class: 'pills' }, toggle, picker('cover', L('เปลี่ยนรูปปก','Change cover'), [icon('camera', 17), L('ปก','Cover')], COVER))),
    h('div', { class: 'about' }, picker('photo', L('เปลี่ยนรูปโปรไฟล์','Change profile picture'), round, FACE, true), words, note),
    form);
}
