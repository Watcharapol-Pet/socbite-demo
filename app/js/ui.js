// ตัวช่วยสร้างหน้าจอ: h('div', { class: 'card' }, 'ข้อความ', ลูก...)
// ข้อความจากไฟล์เนื้อหาถูกใส่เป็นตัวอักษรล้วนเสมอ ไม่ถูกอ่านเป็นโค้ด
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

const PATHS = {
  chat: '<path d="M4 5.500h16v11h-8L7.500 20v-3.500H4v-11Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  phone: '<path d="M6 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4 5.700 2 2 0 0 1 6 3.500Z"/>',
  megaphone: '<path d="M4 10v4h3.500L17 19V5L7.500 10H4ZM20 9.500v5M8 14.500l1.200 5h2.600L10.800 16"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0c0 5.500 2 6.500 2 7.500H4c0-1 2-2 2-7.500Z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/>',
  glass: '<path d="M6 3h12M6 21h12M7.500 3v3.500c0 3 4.500 3.700 4.500 5.500s-4.500 2.500-4.500 5.500V21M16.500 3v3.500c0 3-4.500 3.700-4.500 5.500s4.500 2.500 4.500 5.500V21"/>',
  trash: '<path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10 10.500v6M14 10.500v6"/>',
  picture: '<rect x="3" y="4.500" width="18" height="15" rx="2.500"/><circle cx="8.500" cy="9.500" r="1.600"/><path d="m4 17 5-4.500 3.500 3 3-2.500 4.500 4"/>',
  camera: '<path d="M4 8h3.500l1.700-2.500h5.600L16.500 8H20a1.500 1.500 0 0 1 1.500 1.500v8A1.500 1.500 0 0 1 20 19H4a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 4 8Z"/><circle cx="12" cy="13.200" r="3.500"/>',
  pencil: '<path d="M4 20l1.200-4.800L16 4.400a2 2 0 0 1 2.800 0l.8.8a2 2 0 0 1 0 2.800L8.800 18.800ZM13.800 6.600l3.600 3.600"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  eyeOff: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/><path d="M4 20 20 4"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/>',
  home: '<path d="M4 11.500 12 5l8 6.500V19a1 1 0 0 1-1 1h-4.500v-5.500h-5V20H5a1 1 0 0 1-1-1Z"/>',
  lessons: '<path d="M4 5h7v14H4zM15 5h5v6h-5zM15 15h5v4h-5z"/>',
  coin: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 7.5h3.5a2.2 2.2 0 0 1 0 4.5H9.5h4a2.2 2.2 0 0 1 0 4.5H9.5zM9.5 7.5v9M11.5 5.5v2M11.5 16.5v2"/>',
  trend: '<path d="M4 20h16M6 16l4-4 3 3 6-7M15 8h4v4"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20h18"/>',
  office: '<path d="M4 21h16M12 3l8 5H4zM6 10v8M10 10v8M14 10v8M18 10v8"/>',
  scale: '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
  cards: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
  me: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/>',
  fire: '<path d="M12 2.500c1 4.200 5.500 5.600 5.500 11a5.500 5.500 0 0 1-11 0c0-2.700 1.600-4.300 2.700-5.400 0 2.100 1 3.200 2 3.200 0-3.200-1-5.800.8-8.800z" fill="currentColor"/>',
  lock: '<rect x="5" y="11" width="14" height="9.500" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4v1.500A3.500 3.500 0 0 0 7.500 11M17 6h3v1.500a3.500 3.500 0 0 1-3.500 3.500M12 15v5M8 20h8"/>',
  tick: '<path d="m5 12.500 4.500 4.500L19 7.500" stroke-width="3.200"/>',
  moon: '<path d="M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  flag: '<path d="M6 21V4M6 5c4-2.5 8 2 12 0v9c-4 2-8-2.5-12 0"/>',
  bookmark: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.5L6 20V5a1 1 0 0 1 1-1Z"/>',
  cross: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m8.5 8.5 7 7M15.5 8.5l-7 7" stroke="var(--card)"/>',
  sound: '<path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500Z" fill="currentColor"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z" fill="currentColor"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500" fill="currentColor"/><circle cx="16.500" cy="16" r="2.500" fill="currentColor"/>',
  play: '<path d="M8 5.500v13l11-6.500Z" fill="currentColor"/>',
  pause: '<path d="M8.5 6v12M15.5 6v12" stroke-width="4"/>',
  tune: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2.6"/>',
  back: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>',
  check: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.5 12.3 3 3 6-6.5" stroke="var(--card)"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.9 1-.9 1.7V18H9.4v-1.8c0-.7-.3-1.2-.9-1.7Z"/>',
};

export function icon(name, size = 20) {
  const t = document.createElement('template');
  t.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  return t.content.firstChild;
}

export const scene = (name) => `assets/scenes/${name}.webp`;
export const art = (name) => `assets/icons/${name}.svg`;

export function clock(sec) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// เหรียญกระเด็นตอนได้ XP (ตกแต่งอย่างเดียว)
export const coins = () => h('div', { class: 'coins', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => {
  const c = h('i', {}, '฿');
  c.style.cssText = `--x:${Math.round((i / 11 - 0.5) * 320)}px;--y:${-90 - Math.round(Math.random() * 130)}px;animation-delay:${i % 4 * 40}ms`;
  return c;
}));

// หน้ารอแบบเดียวกันทั้งแอป: โลโก้ถูกกัดทีละคำ (ตัวโลโก้อยู่ใน loader.svg) (status ส่งเป็นข้อความหรือ element ก็ได้)
export const biting = (size = 84) => h('img', { class: 'biting', src: new URL('../assets/loader.svg', import.meta.url).href, alt: '', width: size, height: size });
export const waiting = (status, { title, hint } = {}) => h('div', { class: 'wait' }, biting(),
  title && h('h1', {}, title), status instanceof Node ? status : h('p', { role: 'status' }, status),
  hint && h('p', { class: 'safe' }, hint));
