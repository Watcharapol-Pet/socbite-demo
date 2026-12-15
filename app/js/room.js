// อันดับของตัวเองในห้องและเป้าหมายห้อง ตัวกลางคำนวณจากชีต · จำครั้งล่าสุดไว้แสดงระหว่างรอ
import { account, call } from './account.js';
import { read, write } from './store.js';
import { flush } from './sync.js';

export const lastRoom = () => (account() ? read('room', true) : null);

export async function askRoom(clips) {
  await flush();   // ให้ XP ล่าสุดของเราขึ้นชีตก่อน
  const res = await call({ action: 'room', token: account()?.token, clips }, { wait: 15000 });
  if (!res.ok || !account()) return null;
  const data = { rank: res.rank, goal: res.goal, leaderboard:res.leaderboard };
  write('room', data, true);
  if (res.exam) write('exam', res.exam, true);
  if (res.news != null) write('news', { text: res.news }, true);
  dispatchEvent(new Event('socbite:room'));
  return data;
}
