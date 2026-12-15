import {L} from '../lang.js';
// แดชบอร์ดในหน้าฉัน: เวลาเรียน สรุปการเรียน (โดนัทและรายหน่วย) ความถี่การเข้าเรียน
import { h, icon } from '../ui.js';
import { examState } from '../exam.js';
import { dayOf, FIRST_DAY, monthOf, streaks } from '../me.js';

const DATE = new Intl.DateTimeFormat(L('th-TH','en-GB'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const MONTH = new Intl.DateTimeFormat(L('th-TH','en-GB'), { month: 'long', year: 'numeric' });
const DAYS = L(['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],['Su','Mo','Tu','We','Th','Fr','Sa']);
const noon = (day) => new Date(`${day}T12:00:00`);

/* ---------- เวลา ---------- */
// วินาที → [[1, L('ชม.','h')], [12, L('นาที','min')]]
function parts(sec) {
  const m = sec > 0 ? Math.max(1, Math.round(sec / 60)) : 0;
  return [m >= 60 && [Math.floor(m / 60), L('ชม.','h')], (m < 60 || m % 60 > 0) && [m % 60, L('นาที','min')]].filter(Boolean);
}
const say = (sec) => parts(sec).map((x) => x.join(' ')).join(' ');

export function times({ all, done }, spent) {
  const sum = (list) => list.reduce((n, c) => n + c.seconds, 0);
  const total = Object.values(spent).reduce((a, b) => a + b, 0);
  const now = spent[dayOf(Date.now())];
  const row = (mark, name, sec, note) => h('div', {}, h('img', { src: `assets/stats/${mark}.svg`, alt: '', width: 80, height: 80 }), h('div', {}, h('h2', {}, name), h('p', {}, note)),
    h('p', { class: 'big' }, parts(sec).map(([n, u]) => [h('b', { class: 'num' }, n), h('span', {}, u)]).flat()));
  return h('section', { class: 'card times', 'aria-label': L('เวลาเรียน','Study time') },
    row('clock', L('เรียนเสร็จแล้ว','Video completed'), sum(done), L('จาก ','of ')+say(sum(all))),
    row('glass', L('ใช้เวลาเรียน','Study time'), total, now ? L('วันนี้ ','Today ')+say(now) : L('วันนี้ยังไม่ได้เรียน','No study time today')));
}

/* ---------- คะแนนก่อนเรียนและหลังเรียน ---------- */
export function scores(exam = examState()) {
  const pre=exam?.pre?.done, post=exam?.post?.done;
  const diff=pre && post && pre.of===post.of ? post.s-pre.s : null;
  const row=(kind,label,result)=>{
    const pct=result && result.of>0 ? Math.min(100,Math.max(0,100*result.s/result.of)) : 0;
    return h(result?'a':'div',{class:'scoreRow '+kind,href:result?`?exam=${kind}`:null},
      h('span',{class:'scoreLabel'},label,h('img',{src:'assets/stats/'+kind+'.svg',alt:'',width:39,height:39})),
      h('div',{class:'meter'},h('i',{style:`width:${pct}%`})),
      result?h('strong',{class:'num'},result.s,h('small',{},' / '+result.of),icon('next',16)):h('small',{},L('ยังไม่ได้ทำ','Not taken')));
  };
  return h('section',{class:'card resultsPanel'},
    h('header',{},h('h2',{},L('คะแนนแบบทดสอบ','Test scores')),
      diff!=null && h('b',{class:diff>0?'plus':''}, L(diff===0?'คะแนนเท่าเดิม':(diff>0?'เพิ่มขึ้น ':'ลดลง ')+Math.abs(diff)+' คะแนน',diff===0?'No change':(diff>0?'+':'')+diff+' points'))),
    row('pre',L('ก่อนเรียน','Pre-test'),pre),row('post',L('หลังเรียน','Post-test'),post),
    (pre||post) && h('p',{},L('แตะคะแนนเพื่อดูผลแต่ละครั้ง','Tap a score for details')));
}
/* ---------- สรุปการเรียน ---------- */
export function summary({ all, done }, units) {
  const going = all.filter((c) => c.state === 'going').length;
  const groups = [['a', L('เรียนจบ','Completed'), done.length], ['b', L('กำลังเรียน','In progress'), going], ['c', L('ยังไม่เริ่ม','Not started'), all.length - done.length - going]];
  const percent = (n) => Math.round((n / all.length) * 100);
  const R = 80;
  const round = 2 * Math.PI * R;
  let from = 0;
  // ช่วงสีเว้นช่องเล็กน้อยระหว่างกัน ถ้ามีช่วงเดียวเป็นวงเต็ม
  const arcs = groups.map(([cls, , n]) => {
    const long = (n / all.length) * round;
    const gap = n && n < all.length ? 5 : 0;
    const arc = n ? `<circle class="${cls}" r="${R}" cx="110" cy="110" stroke-dasharray="${Math.max(1, long - gap)} ${round}" stroke-dashoffset="${-from - gap / 2}"/>` : '';
    from += long;
    return arc;
  }).join('');
  const ringBox = h('div', { class: 'donut', role: 'img', 'aria-label': groups.map(([, t, n]) => `${t} ${n} ${L('คลิป','lessons')}`).join(' ') });
  ringBox.innerHTML = `<svg viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="dn" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#d6ff66"/><stop offset=".5" stop-color="#b6ff00"/><stop offset="1" stop-color="#7fb000"/></linearGradient></defs><g transform="rotate(-90 110 110)">${arcs}</g></svg>`;
  ringBox.append(h('p', { 'aria-hidden': 'true' }, h('i', {}, icon('tick', 18)), h('b', { class: 'num' }, `${percent(done.length)}%`), h('span', {}, L('เรียนจบ','Completed'))));
  return h('section', { class: 'card sum' }, h('h2', {}, L('สรุปการเรียน','Progress')), h('div', {}, ringBox,
    h('div', { class: 'detail' },
      h('ul', { class: 'key3' }, groups.map(([cls, text, n]) => h('li', {}, h('i', { class: cls }), h('span', {}, text), h('b', { class: 'num' }, n), h('small', { class: 'num' }, `${percent(n)}%`)))),
      h('ul', { class: 'per' }, units.map((u) => {
        const list = all.filter((c) => c.unit === u.id);
        const n = list.filter((c) => c.state === 'done').length;
        return h('li', {}, h('a', { href: `./#unit-${u.id}` }, h('span', {}, `${u.id} ${u.name}`), h('b', { class: 'num' }, `${n}/${list.length}`), h('div', { class: 'meter' }, h('i', { style: `width:${(n / list.length) * 100}%` }))));
      })))));
}

/* ---------- ความถี่ ---------- */
export function frequency(days, spent) {
  let back = 0;      // ย้อนไปกี่เดือน
  const grid = h('div', { class: 'month' });
  const name = h('h3', {});
  const tell = h('p', { class: 'tell', role: 'status' });
  const came = h('b', { class: 'num' });
  const turn = (n) => { back += n; paint(); };
  const old = h('button', { type: 'button', 'aria-label': L('เดือนก่อนหน้า','Previous month'), onclick: () => turn(1) }, icon('next', 20));
  const neu = h('button', { type: 'button', 'aria-label': L('เดือนถัดไป','Next month'), onclick: () => turn(-1) }, icon('next', 20));
  const start = Object.keys(days).sort()[0];

  function pick(c, el) {
    for (const x of grid.querySelectorAll('.on')) x.classList.remove('on');
    el.classList.add('on');
    tell.textContent = `${DATE.format(noon(c.day))} · ${c.n ? `${c.n} ${L('กิจกรรม','activities')}${spent[c.day] ? ` · ${say(spent[c.day])}` : ''}` : L('ไม่ได้เข้าเรียน','No activity')}`;
  }
  function paint() {
    const { gap, first, cells } = monthOf(days, back);
    name.textContent = MONTH.format(noon(first));
    came.textContent = cells.filter((c) => c.n).length;
    grid.replaceChildren(...DAYS.map((_, i) => h('span', {}, DAYS[(i + FIRST_DAY) % 7])),
      ...cells.map((c, i) => {
        const el = h('button', { type: 'button', class: `num l${c.level}${c.today ? ' now' : ''}`, disabled: c.later, 'aria-label': `${DATE.format(noon(c.day))} ${c.n ? `${c.n} ${L('กิจกรรม','activities')}` : L('ไม่ได้เข้าเรียน','No activity')}`, onclick: () => pick(c, el) }, c.date);
        if (!i) el.style.gridColumnStart = gap + 1;
        return el;
      }));
    old.disabled = !start || start >= first;
    neu.disabled = !back;
    tell.textContent = L('แตะวันที่เพื่อดูว่าเรียนไปเท่าไร','Tap a date to see your activity');
  }
  paint();
  return h('section', { class: 'card freq' }, h('h2', {}, L('ความถี่การเข้าเรียน','Activity')), h('div', {},
    h('div', { class: 'cal' }, h('header', {}, old, name, neu), grid),
    h('div', { class: 'side' },
      h('ul', { class: 'came' }, h('li', {}, came, L('วันที่เรียนในเดือน','Study days this month')), h('li', {}, h('b', { class: 'num' }, streaks(days).best), L('วันติดต่อกันนานสุด','Longest streak'))),
      tell,
      h('ul', { class: 'shade' }, h('li', {}, L('เรียนน้อย','Less')), ['l1', 'l2', 'l3'].map((c) => h('li', {}, h('i', { class: c }))), h('li', {}, L('เรียนมาก','More'))))));
}
