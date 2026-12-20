import { place } from '../who.js';
import { h, icon } from '../ui.js';
import { L } from '../lang.js';
import { API } from '../config.js';
import { call, savedLogin, keepLogin } from '../account.js';
import { play } from '../sound.js';
import { forgetUser } from '../store.js';

const SAY = {
  six:L('กรอกตัวเลขให้ครบช่องละ 6 หลัก','Enter six digits in both fields'),
  offline: 'ติดต่อระบบไม่ได้ เช็กอินเทอร์เน็ต แล้วลองใหม่',
  wait: 'ใส่รหัสผิดหลายครั้ง รอ 5 นาทีแล้วลองใหม่',
  wrong_login: 'เลขประจำตัวหรือรหัสผ่านไม่ถูกต้อง ถ้าลืมรหัส ให้ถามครู',
  first_time: 'ไม่พบเลขนี้ หรือเคยตั้งรหัสไปแล้ว เช็กเลขอีกครั้ง ถ้ายังไม่ได้ ให้บอกครู',
  bad_pin: L('รหัสต้องเป็นตัวเลข 6 หลัก','Enter six digits'),
  easy_pin: L('รหัสนี้เดาง่ายเกินไป ลองเปลี่ยนเป็นเลขอื่น','Choose a less predictable PIN'),
  has_pin: 'เลขนี้ตั้งรหัสไปแล้ว ถ้าไม่ได้ตั้งเอง ให้บอกครูทันที',
  mismatch: L('รหัสสองช่องไม่ตรงกัน พิมพ์ใหม่อีกครั้ง','PINs do not match'),
  teacher_off: 'ยังไม่ได้ตั้ง PIN ครู เปิดชีต แผ่น "ตั้งค่า" แล้วใส่ PIN ครู 6 หลัก',
  teacher_easy: 'PIN ครูในชีตเดาง่ายเกินไป เปลี่ยนในแผ่น "ตั้งค่า" ก่อน',
  teacher_wrong: L('PIN ไม่ถูกต้อง ลองใหม่อีกครั้ง','Incorrect PIN. Try again.'),
  teacher_wait: 'ใส่ PIN ผิดหลายครั้ง ระบบพักชั่วคราว ลองใหม่ภายหลัง หรือเปลี่ยน PIN ในแผ่น "ตั้งค่า" แล้วเข้าได้ทันที',
  no_id: L('ใส่เลขประจำตัวให้ครบ 5 หลัก','Enter a 5-digit student ID'),
  no_pin: L('ใส่รหัสผ่านให้ครบ 6 หลัก ถ้ายังไม่เคยตั้งรหัส ให้กดปุ่ม "เข้าครั้งแรก"','Enter a 6-digit PIN or choose First visit.'),
};
const say = (code) => SAY[code] ?? 'ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง';

// รหัสที่เดาง่าย ใช้กติกาเดียวกับตัวกลาง
const easy = (pin, id) => '01234567890'.includes(pin) || '09876543210'.includes(pin) || /^(\d{1,3})\1+$/.test(pin) || pin.includes(id);

let count = 0;
function digits(label, max, props = {}) {
  const id = `f${count += 1}`;
  const input = h('input', { id, type: 'text', inputmode: 'numeric', maxlength: max, placeholder: '•'.repeat(max), spellcheck: 'false', ...props });
  input.addEventListener('input', () => {
    const clean = input.value.replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0xE50).replace(/\D/g, '').slice(0, max);
    if (clean !== input.value) input.value = clean;
  });
  const secret = props.type === 'password';
  const eye = secret && h('button', { type: 'button', class: 'see', 'aria-label': `${L('แสดง','Show ')}${label}`, onclick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eyeOff' : 'eye', 22));
    eye.setAttribute('aria-label', `${show ? L('ซ่อน','Hide ') : L('แสดง','Show ')}${label}`);
  } }, icon('eye', 22));
  return { input, eye, el: h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'box' }, input, eye)) };
}

// done({ token, profile, progress }, remember) เมื่อเข้าได้
export function loginScreen({ done, teach, notice, leave, teacher=false, swap }) {
  const root = h('section', { class: 'login' });
  const trial=!!leave&&!API;
  // หัวหน้า: ปุ่มกลับวงกลมซ้าย โลโก้กลาง · ขวาบนเป็นปุ่ม ⋯ ซ่อนทางเข้าอีกบทบาทไว้ (นักเรียนไม่ต้องเห็นปุ่มครู) · ไม่มีปุ่มเสียงในหน้านี้
  const back=h('a',{class:'gate-back',href:'premiere.html','aria-label':L('กลับหน้าแรก','Back to start')},icon('next',20));
  const brand=h('div',{class:'gate-brand'},h('img',{src:'assets/lime.svg',width:34,height:34,alt:''}),'Soc',h('span',{},'Bite'));
  const role=(me,label,ic)=>h('a',{href:'./?login='+me,'aria-label':label,'aria-current':(me==='teacher')===teacher?'page':null,onclick:e=>{if(!swap||(me==='teacher')===teacher)return e.preventDefault();e.preventDefault();swap(me)}},icon(ic,18));
  const roles=h('nav',{class:'gate-mini','aria-label':L('เลือกผู้ใช้','Choose who you are')},role('teacher',L('ครู','Teacher'),'lessons'),role('student',L('นักเรียน','Student'),'me'));
  const mast=h('header',{class:'gate-mast'},back,brand,roles);
  let remember = true;
  let known = '';
  const enterAs = (r, id, pin) => { if (remember) keepLogin(id, pin); else keepLogin(null); return done(r, remember); };

  // แบบฟอร์มหนึ่งหน้า กดส่งแล้วปุ่มหยุดรับจนกว่าจะได้คำตอบ
  function page(title, hint, fields, submit, buttons, extra, top) {
    const alertBox = h('p', { class: 'verdict bad', role: 'alert', hidden: true });
    const fail = (code, field) => { alertBox.textContent = say(code); alertBox.hidden = false; field?.input.focus(); };
    const busy = (on, btn) => {
      form.querySelectorAll('button, input').forEach((b) => { b.disabled = on; });
      btn?.classList.toggle('busy', on);
      form.setAttribute('aria-busy', on);
    };
    const run = async (fn, btn) => {
      alertBox.hidden = true;
      await fn({ fail, ask: async (body) => { busy(true, btn); const r = await (body.then ? body : call(body)); busy(false, btn); return r; } });
    };
    const main = h('button', { type: 'submit', class: 'btn' }, submit.text);
    const form = h('form', { class: 'card', novalidate: true, onsubmit: (e) => { e.preventDefault(); run(submit.go, main); } },
      h('div', { class: 'head' }, h('h1', { tabindex: '-1' }, title), hint && h('p', {}, hint)),
      fields.map((f) => f.el ?? f), alertBox, main,
      buttons.map(([text, fn, cls = 'btn2']) => { const b = h('button', { type: 'button', class: cls, onclick: () => run(fn, b) }, text); return b; }), extra);
    if(top)form.prepend(h('div',{class:'gate-role'},icon(teacher?'lessons':'me',30)));
    root.replaceChildren(mast,form);
    (notice && !known ? null : form.querySelector('h1'))?.focus({ preventScroll: true });
  }

  function start(code) {
    if (teacher) return pad(code);
    const id = digits(L('เลขประจำตัวนักเรียน 5 หลัก','Student ID · 5 digits'), 5, { name: 'username', autocomplete: trial?'off':'username', value: known || null });
    const pin = digits(L('รหัสผ่าน 6 หลัก','PIN · 6 digits'), 6, { type: 'password', name: 'password', autocomplete: trial?'off':'current-password' });
    const tick = h('input', { type: 'checkbox', onchange: (e) => { remember = e.target.checked; if (!remember) keepLogin(null); } });
    tick.checked = remember;
    // เคยติ๊กให้จำไว้ ใส่ให้เลย · รหัสที่จำไว้กดดูไม่ได้ ต้องพิมพ์เองก่อน
    const saved = trial ? null : savedLogin();
    if (saved && (!known || known === saved.id)) {
      id.input.value = saved.id; pin.input.value = saved.pin; pin.eye.hidden = true;
      pin.input.addEventListener('focus', () => { if (pin.eye.hidden) pin.input.select(); });
      pin.input.addEventListener('input', () => { pin.eye.hidden = false; });
      id.input.addEventListener('input', () => { if (pin.eye.hidden) { pin.input.value = ''; pin.eye.hidden = false; } });
    }
    // กรอกครบแล้วถามชีตรอไว้เลย พอกดปุ่มจึงเข้าได้เร็ว
    let early = null;
    const ready = () => {
      const key = id.input.value + pin.input.value;
      if (trial || key.length !== 11 || early?.key === key) return;
      early = { key, at: Date.now(), job: call({ action: 'login', id: id.input.value, pass: pin.input.value }) };
    };
    [id, pin].forEach((x) => x.input.addEventListener('input', ready));
    ready();
    const enter = async ({ fail, ask }, first) => {
      if (id.input.value.length !== 5) return fail('no_id', id);
      if (!first && pin.input.value.length !== 6) return fail('no_pin', pin);
      known = id.input.value;
      if(trial){
        if(first)return confirm({name:L('นักเรียนทดลอง','Demo student'),id:known,room:'M.5/2',no:'3',sec:'2'});
        pin.input.value='';leave();return;
      }
      const send = () => ask({ action: 'login', id: known, pass: first ? '' : pin.input.value });
      const job = !first && early?.key === known + pin.input.value && Date.now() - early.at < 120000 ? early.job : null;
      early = null;
      let r = await (job ? ask(job) : send());
      if (job && r.error === 'offline') r = await send();
      if (r.ok) return enterAs(r, known, pin.input.value);
      if (['need_pin', 'wrong_login'].includes(r.error) && savedLogin()?.id === known) keepLogin(null);   // ครูล้างหรือเปลี่ยนรหัสแล้ว
      if (r.error === 'need_pin') return confirm(r.profile);
      pin.input.value = ''; pin.eye.hidden = false;
      return fail(first && r.error === 'wrong_login' ? 'first_time' : r.error, first ? id : pin);
    };
    page(L('เข้าสู่ระบบนักเรียน','Student sign-in'), trial?L('ทดลองด้วยเลขสมมติเท่านั้น ไม่ใช้รหัสจริง','Preview only · Use sample digits, never real credentials'):L('เรียนต่อจากจุดที่ค้างไว้','Continue where you left off'),
      [id, pin, !trial && h('label', { class: 'tick' }, tick, h('span', {}, h('b', {}, L('จำเลขและรหัสไว้ในเครื่องนี้', 'Remember my ID and PIN')), h('small', {}, L('ถ้าใช้เครื่องร่วมกับคนอื่น อย่าติ๊กช่องนี้', 'Leave this off on a shared device'))))],
      { text: L('เข้าสู่ระบบ','Sign in'), go: (x) => enter(x, false) },
      [[L('เข้าครั้งแรก ตั้งรหัสผ่าน','First visit · Set PIN'), (x) => enter(x, true)]],
      leave && h('button', { type: 'button', class: 'plain', onclick: leave }, L('ทดลองเรียนโดยไม่เข้าสู่ระบบ','Preview without signing in')), true);
    if (code) { const a = root.querySelector('.verdict'); a.textContent = code; a.hidden = false; }
  }

  // ครูใช้ PIN อย่างเดียว กดครบ 6 ตัวแล้วส่งเอง ใช้แป้นพิมพ์คอมพิวเตอร์ได้ด้วย
  function pad(code) {
    let pin = '', busy = false;
    const alertBox = h('p', { class: 'verdict bad', role: 'alert', hidden: true });
    const dots = h('div', { class: 'pin-dots', role: 'status' }, [0, 1, 2, 3, 4, 5].map(() => h('i', { 'aria-hidden': 'true' })), h('span', { class: 'sr' }));
    const show = () => {
      dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
      dots.lastChild.textContent = L(`ใส่แล้ว ${pin.length} จาก 6 ตัว`, `${pin.length} of 6 digits entered`);
    };
    const fail = (c) => { alertBox.textContent = say(c); alertBox.hidden = false; dots.classList.remove('no'); void dots.offsetWidth; dots.classList.add('no'); };
    const ask = L('ใส่ PIN 6 ตัว', 'Enter your 6-digit PIN');
    const hint = h('p', { role: 'status' }, ask);
    const press = async (k) => {
      if (busy) return;
      if (k === 'del') { pin = pin.slice(0, -1); return show(); }
      if (pin.length > 5) return;
      pin += k; alertBox.hidden = true; show();
      if (pin.length < 6) return;
      busy = true; form.setAttribute('aria-busy', 'true'); hint.textContent = L('กำลังเปิดข้อมูลห้องเรียน…', 'Opening your classes…');
      const r = await call({ action: 'tlogin', pin });
      pin = ''; busy = false; form.removeAttribute('aria-busy'); hint.textContent = ask; show();
      if (r.ok) { document.removeEventListener('keydown', typed); return teach(r); }
      fail(r.error === 'wrong_login' ? 'teacher_wrong' : r.error);
    };
    const typed = (e) => {
      if (!root.isConnected) return document.removeEventListener('keydown', typed);
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.replace(/[๐-๙]/, (c) => c.charCodeAt(0) - 0xE50);
      if (/^\d$/.test(k)) { play('tap'); press(k); } else if (k === 'Backspace') { e.preventDefault(); play('tap'); press('del'); }
    };
    const key = (k) => h('button', { type: 'button', 'data-key': k, onclick: () => press(k) }, k);
    const form = h('form', { class: 'card pin-card', onsubmit: (e) => e.preventDefault() },
      h('div', { class: 'gate-role' }, icon('lock', 30)),
      h('div', { class: 'head' }, h('h1', { tabindex: '-1' }, L('เข้าสู่ระบบครู', 'Teacher sign-in')), hint),
      dots, alertBox,
      h('div', { class: 'pin-pad', role: 'group', 'aria-label': L('แป้นตัวเลข', 'Number pad') }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(String(n))), h('span', {}), key('0'),
        h('button', { type: 'button', class: 'del', 'data-key': 'del', onclick: () => press('del') }, L('ลบ', 'Delete'))),
      leave && h('button', { type: 'button', class: 'btn2', onclick: () => location.assign('./?teacher=sample') }, L('ดูตัวอย่าง', 'View sample')));
    root.replaceChildren(mast, form);
    document.addEventListener('keydown', typed);
    show();
    if (code) { alertBox.textContent = code; alertBox.hidden = false; } else form.querySelector('h1').focus({ preventScroll: true });
  }

  function confirm(profile) {
    // ชื่อยาวย่อตัวอักษร และขึ้นบรรทัดใหม่ที่นามสกุล ไม่ตัดกลางคำ · ไม่นับสระบนล่างและวรรณยุกต์
    const long = Math.max(...[profile.name, profile.last ?? ''].map((t) => t.replace(/[ัิ-ฺ็-๎]/g, '').length));
    page(L('นี่คือเธอใช่ไหม?','Is this you?'), L('ดูชื่อและห้องให้ถูกก่อนตั้งรหัส','Check your name and class before setting a PIN.'),
      [h('div', { class: 'me' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...profile.name.replace(/^[เแโใไ]/, '')][0] ?? '?'),
        h('div', {}, h('b', { class: 'full' + (long > 20 ? ' xs' : long > 13 ? ' sm' : '') }, h('span', {}, profile.name), profile.last && [' ', h('span', {}, profile.last)]), h('span', {}, L(place(profile),profile.room+' · No. '+profile.no)), h('span', {}, L('เลขประจำตัว ','Student ID ')+profile.id)))],
      { text: L('ใช่ ฉันเอง','Yes, continue'), go: () => choose(profile) }, [[L('ไม่ใช่ กลับไปแก้เลข','Change student ID'), () => start()]]);
  }

  function choose(profile) {
    // ช่องซ่อนช่วยให้โปรแกรมจำรหัสของเบราว์เซอร์จับคู่กับเลขประจำตัวได้
    const user = h('input', { type: 'text', name: 'username', autocomplete: 'username', value: profile.id, readonly: true, hidden: true });
    const a = digits(L('รหัสผ่านใหม่ 6 หลัก','New 6-digit PIN'), 6, { type: 'password', autocomplete: 'new-password' });
    const b = digits(L('พิมพ์รหัสใหม่อีกครั้ง','Repeat PIN'), 6, { type: 'password', autocomplete: 'new-password' });
    page(L('ตั้งรหัสผ่านของ','Set PIN for ')+profile.name, L('ใช้รหัสนี้เข้าครั้งต่อไป','Use this PIN next time'),
      [user, a, b, h('div', { class: 'note-box' }, icon('bulb', 22), h('p', {}, trial?L('ตัวอย่างการตั้งรหัสเท่านั้น ไม่มีการบันทึกรหัส','Demo only. No PIN will be saved.'):'ครูดูรหัสนี้ได้ เผื่อเธอลืม จึงอย่าใช้รหัสเดียวกับธนาคารหรือรหัสปลดล็อกมือถือ และอย่าบอกเพื่อน'))],
      { text: L('บันทึกและเริ่มเรียน','Save and start'), go: async ({ fail, ask }) => {
        const pin = a.input.value;
        if (pin.length !== 6) return fail('bad_pin', a);
        if (easy(pin, profile.id)) return fail('easy_pin', a);
        if (pin !== b.input.value) { b.input.value = ''; return fail('mismatch', b); }
        if(trial){a.input.value=b.input.value='';leave();return;}
        const r = await ask({ action: 'setpin', id: profile.id, pin });
        if (r.ok) {
          // บัญชีใหม่ (หรือครูล้างแล้ว) ที่หลังบ้านไม่มีความคืบหน้า: ล้างข้อมูลเก่าของเลขนี้ในเครื่อง ไม่ให้บทเรียนเปิดค้างจากคนก่อน
          if (!Object.keys(r.progress ?? {}).length) forgetUser(profile.id);
          return enterAs(r, profile.id, pin);
        }
        if (r.error === 'offline') {   // อาจบันทึกไปแล้วแต่คำตอบมาไม่ถึง ลองเข้าด้วยรหัสนี้ตอนกดซ้ำ
          fail('offline');
          return null;
        }
        if (r.error === 'has_pin') {
          const again = await ask({ action: 'login', id: profile.id, pass: pin });
          if (again.ok) return enterAs(again, profile.id, pin);
        }
        return fail(r.error, a);
      } }, [[L('กลับ','Back'), () => start(), 'plain']]);
  }

  start(notice);
  return root;
}
