import { place } from '../who.js';
import { h, icon } from '../ui.js';
import { L } from '../lang.js';
import { API } from '../config.js';
import { call } from '../account.js';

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
  teacher_off: 'ยังไม่ได้ตั้งรหัสครู เปิดชีต แผ่น "ตั้งค่า" แล้วใส่รหัสครูกับ PIN ครู',
  teacher_easy: 'PIN ครูในชีตเดาง่ายเกินไป เปลี่ยนในแผ่น "ตั้งค่า" ก่อน',
  teacher_wrong: 'รหัสครูหรือ PIN ไม่ถูกต้อง',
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
  const eye = secret && h('button', { type: 'button', class: 'plain', 'aria-label': `แสดง${label}`, onclick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.textContent = show ? L('ซ่อน','Hide') : L('แสดง','Show');
    eye.setAttribute('aria-label', `${show ? L('ซ่อน','Hide') : L('แสดง','Show')}${label}`);
  } }, L('แสดง','Show'));
  return { input, el: h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'box' }, input, eye)) };
}

// done({ token, profile, progress }, remember) เมื่อเข้าได้
export function loginScreen({ done, teach, notice, leave, teacher=false }) {
  const root = h('section', { class: 'login' });
  const trial=!!leave&&!API;
  const back=h('a',{class:'gate-back',href:'premiere.html'},icon('next',18),L('กลับ','Back'));
  const brand=h('div',{class:'gate-brand'},h('img',{src:'assets/lime.svg',width:34,height:34,alt:''}),'Soc',h('span',{},'Bite'));
  const mast=h('header',{class:'gate-mast'},back,brand,h('a',{href:'./?login='+(teacher?'student':'teacher')},teacher?L('นักเรียน','Student'):L('ครู','Teacher')));
  let remember = true;
  let known = '';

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
      await fn({ fail, ask: async (body) => { busy(true, btn); const r = await call(body); busy(false, btn); return r; } });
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
    if(teacher){
      const id=digits(L('รหัสครู 6 หลัก','Teacher ID · 6 digits'),6,{type:'password',name:'username',autocomplete:'username'});
      const pass=digits(L('PIN 6 หลัก','PIN · 6 digits'),6,{type:'password',name:'password',autocomplete:'current-password'});
      const keep=h('input',{type:'checkbox'});
      page(L('เข้าสู่ระบบครู','Teacher sign-in'),L('ดูความคืบหน้าและผลสอบของนักเรียน','See student progress and test results'),[id,pass,h('label',{class:'tick'},keep,h('span',{},h('b',{},'จำฉันไว้ในเครื่องนี้ 30 วัน'),h('small',{},'ใช้กับเครื่องของครูเท่านั้น เพราะเปิดแล้วเห็นข้อมูลนักเรียนทุกคน')))],
       {text:L('เข้าสู่ระบบ','Sign in'),go:async({fail,ask})=>{
         if(id.input.value.length!==6||pass.input.value.length!==6)return fail('six',id.input.value.length!==6?id:pass);
         const r=await ask({action:'tlogin',id:id.input.value,pin:pass.input.value,remember:keep.checked});
         if(r.ok)return teach(r,keep.checked);
         pass.input.value='';
         return fail(r.error==='wrong_login'?'teacher_wrong':r.error,pass);
       }},leave?[[L('ดูตัวอย่าง','View sample'),()=>location.assign('./?teacher=sample')]]:[],null,true);
      return;
    }
    const id = digits(L('เลขประจำตัวนักเรียน 5 หลัก','Student ID · 5 digits'), 5, { name: 'username', autocomplete: trial?'off':'username', value: known || null });
    const pin = digits(L('รหัสผ่าน 6 หลัก','PIN · 6 digits'), 6, { type: 'password', name: 'password', autocomplete: trial?'off':'current-password' });
    const tick = h('input', { type: 'checkbox', onchange: (e) => { remember = e.target.checked; } });
    tick.checked = remember;
    const enter = async ({ fail, ask }, first) => {
      if (id.input.value.length !== 5) return fail('no_id', id);
      if (!first && pin.input.value.length !== 6) return fail('no_pin', pin);
      known = id.input.value;
      if(trial){
        if(first)return confirm({name:L('นักเรียนทดลอง','Demo student'),id:known,room:'M.5/2',no:'3',sec:'2'});
        pin.input.value='';leave();return;
      }
      const r = await ask({ action: 'login', id: known, pass: first ? '' : pin.input.value });
      if (r.ok) return done(r, remember);
      if (r.error === 'need_pin') return confirm(r.profile);
      pin.input.value = '';
      return fail(first && r.error === 'wrong_login' ? 'first_time' : r.error, first ? id : pin);
    };
    page(L('เข้าสู่ระบบนักเรียน','Student sign-in'), trial?L('ทดลองด้วยเลขสมมติเท่านั้น ไม่ใช้รหัสจริง','Preview only · Use sample digits, never real credentials'):L('เรียนต่อจากจุดที่ค้างไว้','Continue where you left off'),
      [id, pin, !trial && h('label', { class: 'tick' }, tick, h('span', {}, h('b', {}, 'จำฉันไว้ในเครื่องนี้'), h('small', {}, 'ถ้าใช้เครื่องร่วมกับคนอื่น อย่าติ๊กช่องนี้')))],
      { text: L('เข้าสู่ระบบ','Sign in'), go: (x) => enter(x, false) },
      [[L('เข้าครั้งแรก ตั้งรหัสผ่าน','First visit · Set PIN'), (x) => enter(x, true)]],
      leave && h('button', { type: 'button', class: 'plain', onclick: leave }, L('ทดลองเรียนโดยไม่เข้าสู่ระบบ','Preview without signing in')), true);
    if (code) { const a = root.querySelector('.verdict'); a.textContent = code; a.hidden = false; }
  }

  function confirm(profile) {
    page(L('นี่คือเธอใช่ไหม?','Is this you?'), L('ดูชื่อและห้องให้ถูกก่อนตั้งรหัส','Check your name and class before setting a PIN.'),
      [h('div', { class: 'me' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...profile.name.replace(/^[เแโใไ]/, '')][0] ?? '?'),
        h('div', {}, h('b', {}, profile.name), h('span', {}, L(place(profile),profile.room+' · No. '+profile.no)), h('span', {}, L('เลขประจำตัว ','Student ID ')+profile.id)))],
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
        if (r.ok) return done(r, remember);
        if (r.error === 'offline') {   // อาจบันทึกไปแล้วแต่คำตอบมาไม่ถึง ลองเข้าด้วยรหัสนี้ตอนกดซ้ำ
          fail('offline');
          return null;
        }
        if (r.error === 'has_pin') {
          const again = await ask({ action: 'login', id: profile.id, pass: pin });
          if (again.ok) return done(again, remember);
        }
        return fail(r.error, a);
      } }, [[L('กลับ','Back'), () => start(), 'plain']]);
  }

  start(notice);
  return root;
}
