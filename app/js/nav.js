// ปัดย้อนกลับ = ขึ้นทีละชั้น (ครูสั่ง 20 ธ.ค. 2569)
// หน้าหลัก → บทเรียน/การ์ด/อันดับ/ฉัน → หน่วย หรือ การ์ดใบเดียว
// ประวัติของเบราว์เซอร์ในหน้ารวมเก็บเป็นลำดับชั้นเสมอ เช่น [#home, #lessons, #unit-2] ไม่ใช่ทุกหน้าที่เคยกด
const GOTO = 'socdemo.goto';

export const parentOf = (hash) => !hash || hash === '#home' ? null
  : hash.startsWith('#unit-') ? '#lessons' : hash.startsWith('#card-') ? '#cards' : '#home';
const chainOf = (hash) => { const c = []; for (let x = hash; parentOf(x); x = parentOf(x)) c.unshift(x); return c; };
const depth = () => history.state?.socbite ?? null;

// สร้างประวัติใหม่จากหน้าหลัก: แทนรายการปัจจุบันด้วย #home แล้วต่อด้วยชั้นของหน้าเป้าหมาย
function build(hash) {
  const base = location.pathname + location.search;
  history.replaceState({ socbite: 0 }, '', base + '#home');
  chainOf(hash).forEach((x, i) => history.pushState({ socbite: i + 1 }, '', base + x));
}

// หน้ารวม: ดักลิงก์ภายใน แล้วไปหน้าเป้าหมายโดยถอยกลับถึงหน้าหลักก่อน (ไม่สะสมประวัติ)
export function hubHistory(paint) {
  let shown = null;
  const draw = () => { shown = location.hash; return paint(true); };
  const goTo = (hash) => {
    const d = depth() || 0;
    if (!d) { build(hash); return draw(); }
    addEventListener('popstate', () => { build(hash); draw(); }, { once: true });
    history.go(-d);
  };
  if (depth() === null) build(location.hash || '#home');
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname || u.search !== location.search) return;
    e.preventDefault();
    const hash = u.hash || '#home';
    if (hash !== location.hash) goTo(hash);
  });
  addEventListener('hashchange', () => {
    if (location.hash === shown) return;
    if (depth() === null) {   // เปลี่ยน hash จากโค้ดส่วนอื่น: ถอยรายการที่เพิ่งเพิ่มออก แล้วไปแบบลำดับชั้น
      const hash = location.hash;
      addEventListener('popstate', () => goTo(hash), { once: true });
      return history.back();
    }
    draw();
  });
  const go = (() => { try { const g = sessionStorage.getItem(GOTO); sessionStorage.removeItem(GOTO); return g; } catch { return null; } })();
  return { goTo, first: () => (go && go !== location.hash ? goTo(go) : draw()) };
}

// หน้าบทเรียนและแบบทดสอบ: ลิงก์กลับหน้ารวม ให้ถอยกลับไปหน้าที่มา แทนการเปิดหน้าใหม่ซ้อน
export function backToHub() {
  let fromHub = false;
  try { const r = new URL(document.referrer); fromHub = r.origin === location.origin && r.pathname === location.pathname && !r.search; } catch { /* เปิดตรง */ }
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname || u.search) return;
    e.preventDefault();
    const hash = u.hash || '#home';
    if (fromHub && history.length > 1) {
      // ปุ่ม × ออกจากบทเรียน: กลับหน้าที่เข้ามาเฉย ๆ · ลิงก์ "กลับหน้าแรก": กลับแล้วไปหน้าหลัก
      if (!a.classList.contains('leave')) try { sessionStorage.setItem(GOTO, hash); } catch { /* กลับหน้าที่มาเฉย ๆ */ }
      history.back();
    } else location.replace(u.pathname + hash);
  });
}
