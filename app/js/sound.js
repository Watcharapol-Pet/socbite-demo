// เสียงทั้งหมดสังเคราะห์สดในเครื่อง ไม่มีไฟล์เสียงให้โหลดและไม่มีเรื่องลิขสิทธิ์
// ใช้โทนและทางคอร์ดชุดเดียวกับเพลงในคลิป (C – G – Am – F)
const KEY = 'socdemo.sound';
const VOLUME = { sfx: 0.9, music: 0.8, exam: 1.5 };   // เพลงสอบทำไว้เบากว่า จึงขยายตอนเล่น
const BPM = 96;

const prefs = { sound: true, music: true };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY))); } catch { /* ใช้ค่าเริ่มต้น */ }

const watchers = new Set();
let ctx = null;
const loops = {};       // Promise ของเพลงที่เตรียมไว้ แยกตามชื่อเพลง
let playing = null;    // { name, src, gain }
let wanted = '';       // เพลงที่หน้าจอนี้อยากได้: quiz ควิซ · exam ทำแบบทดสอบ · late สองนาทีสุดท้าย · ว่าง = ไม่มีเพลง

const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function audio() {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  return ctx;
}

// โน้ตหนึ่งตัว: เสียงใสแบบระนาดเหล็ก partials = ความดังของเสียงคู่ขนานแต่ละชั้น
function tone(ac, out, at, freq, length, peak, partials = [1, 0.25, 0.08]) {
  partials.forEach((p, i) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.frequency.value = freq * (i + 1);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak * p, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length / (1 + i * 0.4));
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  });
}

const SFX = {
  tap(ac, out, t) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.06);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.1);
  },
  // เป้าหมาย K P A V: ไล่เสียงสูงขึ้นทีละด้าน · ดังเท่าเสียงแตะปุ่มอื่น (วัดพลังเสียงแล้วใกล้กัน)
  step(ac, out, t, n) { tone(ac, out, t, hz([72, 76, 79, 84][n] ?? 72), 0.3, 0.075); },
  good(ac, out, t) { [[79, 0], [84, 0.09], [88, 0.18]].forEach(([n, d]) => tone(ac, out, t + d, hz(n), 0.5, 0.14)); },
  // ผิด: สองโน้ตต่ำนุ่ม ๆ ไม่ดุ
  bad(ac, out, t) { [[62, 0], [57, 0.14]].forEach(([n, d]) => tone(ac, out, t + d, hz(n), 0.34, 0.2, [1, 0.12])); },
  note(ac, out, t) { tone(ac, out, t, hz(84), 0.5, 0.12); },
  coin(ac, out, t) { tone(ac, out, t + 0.3, hz(93), 0.2, 0.09); tone(ac, out, t + 0.37, hz(100), 0.5, 0.09); },
  // เปิดหน้าอันดับ: แตรสั้น ๆ ไล่ขึ้นแล้วจบด้วยคอร์ดสดใส ราว 1 วินาที
  cheer(ac, out, t) {
    [[72, 0], [76, 0.1], [79, 0.2]].forEach(([n, d]) => tone(ac, out, t + d, hz(n), 0.22, 0.1));
    [84, 88, 91].forEach((n) => tone(ac, out, t + 0.32, hz(n), 0.9, 0.065, [1, 0.35, 0.12]));
    for (let k = 0; k < 5; k++) tone(ac, out, t + 0.45 + k * 0.07, hz(96 + (k % 3) * 3), 0.25, 0.025);
  },
  medal(ac, out, t) {
    tone(ac, out, t, hz(79), 0.2, 0.13);
    tone(ac, out, t + 0.12, hz(84), 0.2, 0.13);
    [84, 88, 91, 96].forEach((n) => tone(ac, out, t + 0.26, hz(n), 1.5, 0.08, [1, 0.4, 0.15]));
    for (let k = 0; k < 7; k++) tone(ac, out, t + 0.4 + k * 0.08, hz(100 + (k % 3) * 2), 0.3, 0.035);
  },
};

export function play(name, n) {
  if (!prefs.sound) return;
  const ac = audio();
  if (!ac) return;
  const out = ac.createGain();
  out.gain.value = VOLUME.sfx;
  out.connect(ac.destination);
  SFX[name](ac, out, ac.currentTime + 0.005, Number(n));
}

/* ---------- เพลงตอนทำควิซ ---------- */
// 8 ห้อง ราว 20 วินาที วนต่อกันสนิท ทำนองเว้นช่องให้คิด
const CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
const MELODY = [   // [จังหวะที่, โน้ต]
  [0, 76], [1.5, 79], [3, 76], [4.5, 74], [6, 71], [8, 72], [9.5, 76], [11, 72], [12.5, 69], [14, 72],
  [16, 79], [17.5, 76], [19, 79], [20.5, 74], [22, 79], [24, 76], [25.5, 72], [27, 69], [28.5, 72], [30, 74],
];

export function renderLoop(rate = 24000) {
  const beat = 60 / BPM;
  const len = 32 * beat;
  const OC = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
  // ทำสองรอบแล้วใช้รอบหลัง หางเสียงของท้ายเพลงจึงต่อเข้าต้นเพลงพอดี
  const ac = new OC(1, Math.ceil(len * 2 * rate), rate);
  for (const start of [0, len]) {
    for (let b = 0; b < 32; b++) {
      const chord = CHORDS[Math.floor(b / 4) % 4];
      const t = start + b * beat;
      if (b % 2 === 0) tone(ac, ac.destination, t, hz(chord[b % 4 ? 2 : 0] - 12), beat * 1.8, 0.13, [1, 0.2]);
      // คอร์ดแตกโน้ตทีละครึ่งจังหวะ
      [chord[b % 3], chord[(b + 1) % 3] + 12].forEach((n, i) => tone(ac, ac.destination, t + i * beat / 2, hz(n), beat * 1.2, 0.05, [1, 0.35, 0.12]));
    }
    MELODY.forEach(([b, n]) => tone(ac, ac.destination, start + b * beat, hz(n), beat * 2.2, 0.085, [1, 0.3, 0.1]));
  }
  return new Promise((resolve, reject) => {
    ac.oncomplete = (e) => resolve({ buffer: e.renderedBuffer, len });
    ac.startRendering()?.catch?.(reject);
  });
}

/* ---------- เพลงตอนทำแบบทดสอบ ---------- */
// 120 จังหวะต่อนาที เข็มนาฬิกาเดินพอดีวินาทีละหนึ่งครั้งและตรงจังหวะเพลง · ทางคอร์ดไมเนอร์ Am – F – C – G ให้รู้สึกท้าทายแต่ไม่กดดัน
const EXAM_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const EXAM_MELODY = [[0, 69], [3, 72], [4, 76], [7, 74], [8, 72], [12, 69], [16, 67], [19, 72], [20, 76], [23, 79], [24, 74], [28, 71],
  [32, 81], [35, 79], [36, 76], [40, 77], [43, 76], [44, 72], [48, 76], [51, 79], [52, 84], [56, 83], [59, 79], [60, 74]];

// เข็มนาฬิกา: เสียงเคาะสั้นสองชั้น ติ๊กสูง ต็อกต่ำ
function tick(ac, out, at, high, peak) {
  [[high ? 2400 : 1750, 0.022, 1], [high ? 5200 : 3900, 0.009, 0.5]].forEach(([f, length, p]) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    g.gain.setValueAtTime(peak * p, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length * 2);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + length * 2 + 0.01);
  });
}

export function renderExam(late = false, rate = 24000) {
  const beat = 0.5;
  const len = 64 * beat;
  const OC = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
  const ac = new OC(1, Math.ceil(len * 2 * rate), rate);
  for (const start of [0, len]) {
    for (let b = 0; b < 64; b++) {
      const chord = EXAM_CHORDS[Math.floor(b / 8) % 4];
      const t = start + b * beat;
      if (b % 2 === 0) tick(ac, ac.destination, t, b % 4 === 0, late ? 0.34 : 0.24);
      else if (late) tick(ac, ac.destination, t, false, 0.16);
      if (b % 4 === 0) tone(ac, ac.destination, t, hz(chord[0] - 12), beat * 3.4, 0.15, [1, 0.3]);       // เบส
      if (late && b % 4 === 2) tone(ac, ac.destination, t, hz(chord[0] - 12), beat * 1.2, 0.1, [1, 0.3]);
      [chord[0] + 12, chord[(b % 2) + 1] + 12].forEach((n, i) => tone(ac, ac.destination, t + (i * beat) / 2, hz(n), beat * 0.7, 0.036, [1, 0.3]));   // ตัวโน้ตวิ่งเบา ๆ
    }
    EXAM_MELODY.forEach(([b, n]) => tone(ac, ac.destination, start + b * beat, hz(n), beat * 3, 0.06, [1, 0.25, 0.08]));
  }
  return new Promise((resolve, reject) => {
    ac.oncomplete = (e) => resolve({ buffer: e.renderedBuffer, len });
    ac.startRendering()?.catch?.(reject);
  });
}

const RENDER = { quiz: () => renderLoop(), exam: () => renderExam(), late: () => renderExam(true) };
const loopOf = (name) => (loops[name] ??= RENDER[name]().catch((err) => { delete loops[name]; throw err; }));
// ปุ่มเพลงของควิซไม่มีผลกับแบบทดสอบ แบบทดสอบใช้ปุ่มเสียงปุ่มเดียว
const allowed = () => wanted && prefs.sound && (wanted !== 'quiz' || prefs.music);

async function updateMusic() {
  const on = allowed();
  const next = wanted;
  if (on && playing && playing.name !== next) { await loopOf(next); if (wanted !== next) return; }   // เพลงใหม่พร้อมก่อนจึงสลับ ไม่มีช่วงเงียบ
  if (!allowed() || (playing && playing.name !== wanted)) {
    if (!playing) return;
    const { src, gain } = playing;
    playing = null;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    src.stop(ctx.currentTime + 0.8);
    if (!allowed()) return;
  }
  const ac = audio();
  if (playing || !ac) return;
  const name = wanted;
  const { buffer, len } = await loopOf(name);
  if (playing || wanted !== name || !allowed()) return;   // เปลี่ยนใจระหว่างเตรียมเพลง
  const src = ac.createBufferSource();
  const gain = ac.createGain();
  Object.assign(src, { buffer, loop: true, loopStart: len, loopEnd: len * 2 });
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(name === 'quiz' ? VOLUME.music : VOLUME.exam, ac.currentTime, 0.5);
  src.connect(gain).connect(ac.destination);
  src.start(0, len);
  playing = { name, src, gain };
}

// เตรียมเพลงล่วงหน้าตอนอยู่หน้าการ์ดสรุป เข้าควิซแล้วเพลงขึ้นทันที
export function prepareMusic() {
  if (musicOn()) loopOf('quiz').catch(() => {});
}
// เตรียมเสียงสอบตั้งแต่หน้าปก
export const prepareExam = () => { if (prefs.sound) loopOf('exam').catch(() => {}); };

export function music(name) {
  wanted = name || '';
  updateMusic().catch((err) => console.warn('เปิดเพลงไม่ได้', err));
}

/* ---------- เปิดปิดเสียง ---------- */
export const musicOn = () => prefs.sound && prefs.music;
export const soundOn = () => prefs.sound;

function change(next) {
  Object.assign(prefs, next);
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ใช้ได้เฉพาะรอบนี้ */ }
  watchers.forEach((fn) => fn());
  music(wanted);
}
export const toggleSound = () => { change({ sound: !prefs.sound }); if (prefs.sound) play('tap'); };   // เปิดแล้วได้ยินทันทีว่าเปิด
export const toggleMusic = () => change(musicOn() ? { music: false } : { sound: true, music: true });
// เรียก fn เมื่อการตั้งค่าเปลี่ยน คืนฟังก์ชันเลิกติดตาม
export function onSoundChange(fn) { watchers.add(fn); return () => watchers.delete(fn); }

export function initSound() {
  // มือถือยอมให้มีเสียงหลังผู้ใช้แตะจอครั้งแรกเท่านั้น
  document.addEventListener('click', (e) => {
    if (!prefs.sound) return;
    const ac = audio();
    if (ac?.state !== 'running') ac?.resume();
    // ทุกจุดที่กดได้: ปุ่ม ลิงก์ หัวข้อพับ ช่องติ๊ก ตัวเลือก (กดที่ป้ายชื่อ เบราว์เซอร์ส่งต่อไปที่ช่องติ๊กเอง จึงดังครั้งเดียว)
    const at = e.target.closest('button, a[href], summary, select, [role="button"], input:is([type="checkbox"], [type="radio"], [type="range"])');
    if (at) at.dataset.step ? play('step', at.dataset.step) : play('tap');
  }, true);
  // ปลุกระบบเสียงให้พร้อมก่อนปล่อยนิ้ว เสียงแรกจึงไม่ช้า
  const wake = () => { if (prefs.sound && audio()?.state === 'suspended') ctx.resume(); };
  for (const type of ['pointerdown', 'touchend']) document.addEventListener(type, wake, { passive: true, capture: true });
  // พับจอหรือสลับแอปแล้วเงียบทันที
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend(); else ctx?.resume(); });
}
