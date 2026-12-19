// ริบบิ้นโปรยทั่วจอ ราว 3 วินาที แล้วหายเอง · ไม่บังการแตะ · คนที่ตั้งเครื่องให้ลดการเคลื่อนไหวจะไม่เห็น
const COLORS = ['#b6ff00', '#e8ff9a', '#ffd84a', '#fff4b8', '#dfe7ec', '#e9a46a', '#ffffff'];

export function confetti({ count = 110, time = 3200 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const r = (a, b) => a + Math.random() * (b - a);
  // ครึ่งหนึ่งพุ่งจากมุมล่างซ้ายขวา อีกครึ่งร่วงจากด้านบน
  const bits = Array.from({ length: count }, (_, i) => {
    const side = i % 3;
    const from = side === 2 ? { x: r(0, W), y: r(-H * 0.4, -10), vx: r(-0.6, 0.6), vy: r(1, 3) }
      : { x: side ? W + 10 : -10, y: H * r(0.55, 0.8), vx: (side ? -1 : 1) * r(3.5, 8), vy: r(-13, -7) };
    return { ...from, w: r(6, 10), h: r(10, 18), a: r(0, 6.3), spin: r(-0.25, 0.25), flip: r(0, 6.3), fs: r(0.08, 0.2), color: COLORS[i % COLORS.length], curl: i % 4 === 0 };
  });
  const start = performance.now();
  let last = start;
  function frame(now) {
    const t = now - start, k = Math.min(2.5, (now - last) / 16.7);
    last = now;
    g.clearRect(0, 0, W, H);
    g.globalAlpha = t > time - 600 ? Math.max(0, (time - t) / 600) : 1;
    for (const b of bits) {
      b.vy = Math.min(b.vy + 0.28 * k, 4.2);
      b.vx *= 0.985 ** k;
      b.x += (b.vx + Math.sin(b.flip) * 0.8) * k;
      b.y += b.vy * k;
      b.a += b.spin * k; b.flip += b.fs * k;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.flip));
      g.fillStyle = b.color;
      if (b.curl) { g.strokeStyle = b.color; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, 0); g.bezierCurveTo(-3, -8, 3, 8, 8, 0); g.stroke(); }
      else g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    if (t < time && c.isConnected) requestAnimationFrame(frame); else c.remove();
  }
  requestAnimationFrame(frame);
}
