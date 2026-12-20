// ตัวเล่นคลิป: ทุกแหล่งคลิปมีคำสั่งชุดเดียวกัน play / pause / seek / time / destroy
// และแจ้งกลับผ่าน on.ready, on.state('playing' | 'paused' | 'buffering' | 'ended'), on.error
import { h } from './ui.js';

const LOAD_TIMEOUT = 15000;

// startAt = วินาทีที่ให้เริ่มเล่น (เรียนต่อจากเดิม)
export function createPlayer(holder, source, startAt, on) {
  if (source.type === 'youtube') return youtube(holder, source.id, Math.floor(startAt), on);
  if (source.type === 'mp4') return mp4(holder, source.url, startAt, on);
  throw new Error(`ไม่รู้จักแหล่งคลิป ${source.type}`);
}

let apiPromise = null;
function loadApi() {
  apiPromise ??= new Promise((resolve, reject) => {
    const fail = (msg) => { apiPromise = null; reject(new Error(msg)); };
    const timer = setTimeout(() => fail('YouTube ใช้เวลาเปิดนานเกินไป'), LOAD_TIMEOUT);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(window.YT); };
    document.head.append(h('script', {
      src: 'https://www.youtube.com/iframe_api',
      onerror: () => { clearTimeout(timer); fail('เปิด YouTube ไม่ได้'); },
    }));
  });
  return apiPromise;
}

function youtube(holder, id, startAt, on) {
  let yt = null;
  let dead = false;
  let playing = false;
  let last = 0;
  let stamp = 0;
  const slot = h('div');
  holder.append(slot);

  loadApi().then((YT) => {
    if (dead) return;
    const timer = setTimeout(() => !dead && on.error(new Error('คลิปไม่ตอบสนอง')), LOAD_TIMEOUT);
    const names = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering' };
    const player = new YT.Player(slot, {
      videoId: id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { start: startAt, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, hl: 'th', origin: location.origin },
      events: {
        onReady: () => { clearTimeout(timer); if (!dead) { yt = player; on.ready(); } },
        onStateChange: (e) => {
          if (dead || !names[e.data]) return;
          playing = e.data === 1;
          stamp = performance.now();
          // ในคลิปมีคำบรรยายอยู่แล้ว ปิดคำบรรยายอัตโนมัติของ YouTube ไม่ให้ซ้อนกัน
          if (playing) player.unloadModule?.('captions');
          on.state(names[e.data]);
        },
        onError: (e) => { clearTimeout(timer); if (!dead) on.error(new Error(`YouTube แจ้งรหัส ${e.data}`)); },
      },
    });
  }).catch((err) => !dead && on.error(err));

  return {
    play: () => yt?.playVideo(),
    pause: () => yt?.pauseVideo(),
    seek: (t) => { last = t; stamp = performance.now(); yt?.seekTo(t, true); },
    // YouTube ส่งเวลามาเป็นช่วง ๆ จึงประมาณเวลาระหว่างช่วง เพื่อให้หยุดตรงจุด
    time() {
      const raw = yt?.getCurrentTime() ?? 0;
      const now = performance.now();
      if (raw !== last) { last = raw; stamp = now; }
      return playing ? last + Math.min((now - stamp) / 1000, 0.4) : last;
    },
    // อุ่นคลิป (ครูสั่ง 20 ธ.ค. 2569): ความชัดตอนนี้ + ปิด/เปิดเสียง
    quality: () => yt?.getPlaybackQuality?.() ?? '',
    mute: (on) => { if (!yt) return; if (on) yt.mute(); else yt.unMute(); },
    destroy() { dead = true; yt?.destroy(); holder.replaceChildren(); },
  };
}

function mp4(holder, url, startAt, on) {
  const v = h('video', {
    src: url, playsinline: true, preload: 'auto',
    onloadedmetadata: () => { v.currentTime = startAt; on.ready(); },
    onplaying: () => on.state('playing'),
    onpause: () => on.state('paused'),
    onwaiting: () => on.state('buffering'),
    onended: () => on.state('ended'),
    onerror: () => on.error(new Error('เปิดไฟล์คลิปไม่ได้')),
  });
  holder.append(v);
  return {
    play: () => v.play().catch(() => on.state('paused')),
    pause: () => v.pause(),
    seek: (t) => { v.currentTime = t; },
    time: () => v.currentTime,
    destroy() { v.pause(); v.remove(); },
  };
}
