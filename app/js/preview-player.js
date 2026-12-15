// Preview only. The clock drives the same stops, retries and writing tasks as a clip.
export function previewPlayer(holder, source, at, on) {
 let position=at,stamp=0,running=false,dead=false;
 const time=()=>position+(running?(performance.now()-stamp)/1000:0);
 queueMicrotask(()=>{if(!dead)on.ready()});
 return {
   time,seek(t){position=t;stamp=performance.now()},
   play(){position=time();stamp=performance.now();running=true;on.state('playing')},
   pause(){position=time();running=false;on.state('paused')},
   destroy(){dead=true;running=false}
 };
}
