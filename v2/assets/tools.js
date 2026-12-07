/* 照片尋寶大冒險 2：輪盤＋加分板（index.html、wheel.html、scoreboard.html 共用）
   與第一版的差別：儲存用的 key 不同（不會和第一版的分數混在一起）、輪盤加了可愛的轉動聲音 */
(function(){
const NUMS=['202','203','403','404','602','603'];
const COLS=['#F4A6B5','#8CC8EA','#8FD3B0','#F7C873','#C4B2E8','#F9B98C'];
const KEY='photoHunt2.scores.v2',PKEY='photoHunt2.wheel.v1';
const load=(k,d)=>{try{return Object.assign(d,JSON.parse(localStorage.getItem(k)||'{}'))}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
// 點過的按鈕取消焦點，避免空白鍵誤按
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setTimeout(()=>b.blur(),0)},true);

function confetti(host){const box=document.createElement('div');box.className='confetti';host.appendChild(box);
 const cs=['#F4A6B5','#8CC8EA','#8FD3B0','#F7C873','#C4B2E8','#F9B98C','#fff'];
 for(let k=0;k<90;k++){const i=document.createElement('i');i.style.left=Math.random()*100+'%';i.style.background=cs[k%cs.length];
  i.style.setProperty('--dx',(Math.random()*400-200)+'px');i.style.setProperty('--r',(Math.random()*900-450)+'deg');
  i.style.animationDuration=(1.6+Math.random()*1.6)+'s';i.style.animationDelay=(Math.random()*.4)+'s';box.appendChild(i)}
 setTimeout(()=>box.remove(),3800)}

/* ---------- 可愛音效（Web Audio 現場合成，不需要音檔） ---------- */
const SND=(function(){
 let ctx=null,bus=null;
 const PENTA=[659.25,783.99,880,1046.5,1174.66,1318.51]; // E5 G5 A5 C6 D6 E6（五聲音階，怎麼接都好聽）
 function init(){
  if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctx=new A();
   const comp=ctx.createDynamicsCompressor();bus=ctx.createGain();bus.gain.value=.9;bus.connect(comp);comp.connect(ctx.destination)}
  if(ctx.state==='suspended')ctx.resume();return ctx}
 // 木琴般的一個音：基音 + 很快消失的高泛音
 function marimba(c,dest,f,t,vol,dur){
  const mk=(fr,v,d)=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=fr;o.connect(g);g.connect(dest);
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.02)};
  mk(f,vol,dur);mk(f*4,vol*.28,dur*.22)}
 // 彈跳的「噗～」
 function boing(c,dest,t,vol){
  const o=c.createOscillator(),g=c.createGain(),l=c.createOscillator(),lg=c.createGain();
  o.type='sine';o.frequency.setValueAtTime(260,t);o.frequency.exponentialRampToValueAtTime(620,t+.09);o.frequency.exponentialRampToValueAtTime(420,t+.32);
  l.frequency.value=16;lg.gain.value=18;l.connect(lg);lg.connect(o.frequency);
  o.connect(g);g.connect(dest);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.36);
  o.start(t);l.start(t);o.stop(t+.4);l.stop(t+.4)}
 // 開始轉：往上滑的「咻」
 function whoosh(c,dest,t){
  const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(330,t);o.frequency.exponentialRampToValueAtTime(990,t+.22);
  o.connect(g);g.connect(dest);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.16,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.start(t);o.stop(t+.34);
  marimba(c,dest,1568,t+.12,.08,.22)}
 // 停下來：噗～ ＋ 閃亮的琶音
 function stop(c,dest,t){
  boing(c,dest,t,.2);
  [523.25,659.25,783.99,1046.5].forEach((f,k)=>marimba(c,dest,f,t+.2+k*.09,.2,.5));
  [1318.51,1567.98].forEach(f=>marimba(c,dest,f,t+.58,.16,.9))}
 return {
  tick(i,vol){const c=init();if(!c)return;marimba(c,bus,PENTA[i%PENTA.length],c.currentTime,vol||.16,.16)},
  whoosh(){const c=init();if(c)whoosh(c,bus,c.currentTime)},
  stop(){const c=init();if(c)stop(c,bus,c.currentTime)},
  unlock(){init()},
  _render(kind){ // 測試用：離線渲染，回傳最大音量
   const c=new OfflineAudioContext(1,44100*2,44100),g=c.createGain();g.connect(c.destination);
   if(kind==='tick')marimba(c,g,PENTA[0],0,.16,.16);else if(kind==='whoosh')whoosh(c,g,0);else stop(c,g,0);
   return c.startRendering().then(b=>{const d=b.getChannelData(0);let m=0;for(const v of d)m=Math.max(m,Math.abs(v));return m})}
 }
})();

function wheel(root){
 const st=load(PKEY,{noRepeat:true,picked:[],sound:true});
 const R=400,C=400;let html='';
 NUMS.forEach((n,k)=>{const a0=(k*60-90)*Math.PI/180,a1=((k+1)*60-90)*Math.PI/180;
  html+=`<g data-i="${k}"><path d="M${C} ${C}L${C+R*Math.cos(a0)} ${C+R*Math.sin(a0)}A${R} ${R} 0 0 1 ${C+R*Math.cos(a1)} ${C+R*Math.sin(a1)}Z" fill="${COLS[k]}" stroke="#fff" stroke-width="8"/>
  <g transform="rotate(${k*60+30} ${C} ${C})"><text class="lbl" data-a="${k*60+30}" x="${C}" y="${C-R*0.66}" text-anchor="middle" dominant-baseline="middle" font-size="104" fill="#4A3F35" font-family="Huninn,'Noto Sans TC',sans-serif">${n}</text>
  <text class="done" x="${C}" y="${C-R*0.4}" text-anchor="middle" dominant-baseline="middle" font-size="60" fill="#4A3F35" opacity="0">✓</text></g></g>`});
 root.innerHTML=`<div class="tool-wrap"><div class="wheel-box"><svg class="wheel-pointer" viewBox="0 0 90 110"><path d="M45 104L8 30a40 40 0 1 1 74 0z" fill="#E07A8B" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="45" cy="38" r="13" fill="#fff"/></svg>
 <div class="wheel-rot"><svg viewBox="0 0 800 800">${html}</svg></div><button class="wheel-hub" aria-label="轉輪盤">轉！</button></div>
 <div class="wheel-side"><h2>幸運輪盤</h2><div class="result"><div class="lab">按「轉！」看看是誰</div><div class="num">？</div></div>
 <div class="row-ctl"><label class="toggle"><input type="checkbox" class="nr"><span class="sw"></span>抽過不重複</label><label class="toggle"><input type="checkbox" class="snd"><span class="sw"></span>轉動聲音</label><button class="pbtn pink rs">重新開始</button></div>
 <div class="picked"></div><div class="hint">按 空白鍵 或 Enter 也可以轉喔</div></div></div>`;
 const rot=root.querySelector('.wheel-rot'),hub=root.querySelector('.wheel-hub'),res=root.querySelector('.result'),
  num=res.querySelector('.num'),lab=res.querySelector('.lab'),nr=root.querySelector('.nr'),pk=root.querySelector('.picked');
 let angle=0,spinning=false;nr.checked=st.noRepeat;const snd=root.querySelector('.snd'),ptr=root.querySelector('.wheel-pointer');snd.checked=st.sound!==false;
 snd.onchange=()=>{st.sound=snd.checked;save(PKEY,st);if(st.sound){SND.unlock();SND.tick(3)}};
 function upright(){root.querySelectorAll('.lbl').forEach(t=>t.style.transform=`rotate(${-(angle+ +t.dataset.a)}deg)`)}
 function paint(){root.querySelectorAll('svg g[data-i]').forEach(g=>{const on=st.noRepeat&&st.picked.includes(NUMS[+g.dataset.i]);g.style.opacity=on?.32:1;g.querySelector('.done').setAttribute('opacity',on?1:0)});
  pk.innerHTML=st.picked.length?'抽過：'+st.picked.map(n=>`<span>${n}</span>`).join(''):'';save(PKEY,st)}

 // 轉動時，每經過一格分隔線就「滴」一聲（跟著輪盤實際轉動的位置，所以越轉越慢、聲音也越稀）
 function curDeg(){const m=getComputedStyle(rot).transform;if(!m||m==='none')return 0;const v=m.match(/matrix\(([^)]+)\)/);if(!v)return 0;const p=v[1].split(',').map(Number);return Math.atan2(p[1],p[0])*180/Math.PI}
 function wiggle(){try{ptr.animate([{transform:'rotate(0deg)'},{transform:'rotate(-17deg)'},{transform:'rotate(0deg)'}],{duration:120,easing:'ease-out'})}catch(e){}}
 let tickN=0;
 function trackTicks(){let prev=curDeg(),cum=(prev+360)%360,idx=Math.floor(cum/60);
  (function f(){if(!spinning)return;const a=curDeg();let d=a-prev;while(d>180)d-=360;while(d<-180)d+=360;prev=a;cum+=d;
   const ni=Math.floor(cum/60);if(ni!==idx){const n=Math.min(Math.abs(ni-idx),2);idx=ni;wiggle();if(st.sound!==false)for(let q=0;q<n;q++)SND.tick(tickN++,.15)}
   requestAnimationFrame(f)})()}
 function spin(){if(spinning)return;const pool=NUMS.map((n,k)=>k).filter(k=>!(st.noRepeat&&st.picked.includes(NUMS[k])));
  if(!pool.length){lab.textContent='全部抽完了！';num.textContent='★';num.style.fontSize='';return}
  const k=pool[Math.floor(Math.random()*pool.length)];spinning=true;hub.disabled=true;if(window.PhotoHunt&&PhotoHunt.music)PhotoHunt.music.ensure(root.closest('.slide'));res.classList.remove('pop');
  lab.textContent='轉呀轉…';num.textContent='…';num.style.fontSize='';
  const target=(360-(k*60+30)+(Math.random()*36-18)+3600)%360;const cur=((angle%360)+360)%360;
  angle+=360*6+((target-cur+360)%360);rot.style.transform=`rotate(${angle}deg)`;upright();
  if(st.sound!==false){SND.whoosh()}tickN=0;trackTicks();
  setTimeout(()=>{spinning=false;hub.disabled=false;lab.textContent='就是你！';num.textContent=NUMS[k];void res.offsetWidth;res.classList.add('pop');
   if(!st.picked.includes(NUMS[k]))st.picked.push(NUMS[k]);paint();confetti(root.closest('.slide')||document.body);if(st.sound!==false)SND.stop()},4900)}
 hub.onclick=spin;nr.onchange=()=>{st.noRepeat=nr.checked;paint()};
 root.querySelector('.rs').onclick=()=>{st.picked=[];lab.textContent='按「轉！」看看是誰';num.textContent='？';num.style.fontSize='';paint()};
 upright();paint();return {spin};
}

function board(root){
 const st=load(KEY,{p:{}});NUMS.forEach(n=>st.p[n]=st.p[n]||0);
 const stars=(v,col)=>{const m=Math.min(v,10);return `<span style="color:${col}">${'★'.repeat(m)}</span>`+(v>10?`<span class="more">＋${v-10}</span>`:'')};
 root.innerHTML=`<div class="sb"><div class="sb-top"><h2 style="margin:0 20px 0 0">加分板</h2><button class="pbtn pink rs">全部歸零</button></div>
 <div class="sb-pane on classes">${NUMS.map((n,k)=>`<div class="ccard" style="--c:${COLS[k]}"><div class="no">${n}<small>班</small></div><div class="score" data-pn="${n}">0</div><div class="stars" data-ps="${n}"></div>
 <div class="pm"><button class="minus" data-pd="${n}" data-d="-1" aria-label="減一分">−</button><button style="background:${COLS[k]}" data-pd="${n}" data-d="1" aria-label="加一分">＋</button></div></div>`).join('')}</div></div>`;
 function paint(){NUMS.forEach((n,k)=>{root.querySelector(`[data-pn="${n}"]`).textContent=st.p[n];root.querySelector(`[data-ps="${n}"]`).innerHTML=stars(st.p[n],COLS[k])})}
 const bump=el=>{el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')};
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();
  if(b.dataset.pd){const n=b.dataset.pd;st.p[n]=Math.max(0,st.p[n]+ +b.dataset.d);save(KEY,st);paint();bump(root.querySelector(`[data-pn="${n}"]`))}
  else if(b.classList.contains('rs')){if(confirm('確定要把所有分數歸零嗎？')){NUMS.forEach(n=>st.p[n]=0);save(KEY,st);paint()}}});
 addEventListener('storage',e=>{if(e.key===KEY){const s=load(KEY,{p:{}});Object.assign(st.p,s.p);paint()}});
 paint();return {};
}

function musicInit(){
 const NOTE='<svg class="note" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 4v11.55A3.5 3.5 0 1 0 12 19V8h7V4h-9z"/></svg>';
 const PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="5" width="4.5" height="14" rx="1.2"/><rect fill="currentColor" x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>';
 let gestured=false;
 const mark=()=>{gestured=true};
 addEventListener('pointerdown',mark,{passive:true});
 addEventListener('keydown',mark);
 addEventListener('touchstart',mark,{passive:true});
 function fade(audio,target,ms,done){
  if(audio._fade){cancelAnimationFrame(audio._fade);audio._fade=null}
  const start=audio.volume,t0=performance.now();
  (function tick(t){
    const p=Math.min(1,(t-t0)/ms);
    audio.volume=start+(target-start)*p;
    if(p<1)audio._fade=requestAnimationFrame(tick);
    else{audio.volume=target;audio._fade=null;if(done)done()}
  })(t0);
 }
 function paint(btn,on){
  if(!btn)return;
  btn.setAttribute('aria-pressed',on?'true':'false');
  btn.setAttribute('aria-label',on?'pause':'play');
  btn.innerHTML=on?PAUSE:NOTE;
 }
 function stop(m){
  if(!m)return;
  const a=m.audio;
  paint(m.btn,false);
  if(a.paused&&a.volume===0)return;
  fade(a,0,350,()=>{try{a.pause()}catch(e){}});
 }
 function play(m){
  if(!m)return;
  document.querySelectorAll('.slide[data-music]').forEach(s=>{if(s._music&&s._music!==m)stop(s._music)});
  const a=m.audio;
  if(a.paused)a.volume=0;
  const go=()=>{fade(a,.85,400);paint(m.btn,true)};
  try{
    const p=a.play();
    if(p&&p.then)p.then(go).catch(()=>paint(m.btn,false));
    else go();
  }catch(e){paint(m.btn,false)}
 }
 function bind(slide){
  const src=slide.getAttribute('data-music');if(!src)return;
  let audio=slide.querySelector('audio.slide-music');
  if(!audio){audio=document.createElement('audio');audio.className='slide-music';audio.setAttribute('src',src);audio.src=src;audio.loop=true;audio.preload='auto';slide.prepend(audio)}
  let btn=slide.querySelector('.music-btn');
  if(!btn){btn=document.createElement('button');btn.type='button';btn.className='music-btn';slide.prepend(btn)}
  audio.volume=0;paint(btn,false);
  btn.addEventListener('click',e=>{e.stopPropagation();gestured=true;if(audio.paused)play(slide._music);else stop(slide._music)});
  slide._music={audio,btn};
 }
 document.querySelectorAll('.slide[data-music]').forEach(bind);
 function current(){return document.querySelector('.slide.on[data-music]')}
 const NAV=new Set(['ArrowRight','ArrowDown','PageDown',' ','Enter','ArrowLeft','ArrowUp','PageUp','Backspace','Home','End']);
 function onFirst(e){
  if(onFirst.done)return;onFirst.done=true;gestured=true;
  if(e&&e.target&&e.target.closest&&e.target.closest('.music-btn'))return;
  if(e&&e.key&&NAV.has(e.key))return;
  const s=current();if(s&&s._music)play(s._music);
 }
 addEventListener('pointerdown',onFirst,{passive:true,capture:true});
 addEventListener('keydown',onFirst,true);
 function sync(slide){
  document.querySelectorAll('.slide[data-music]').forEach(s=>{
   if(!s._music)return;
   if(s===slide){if(gestured)play(s._music)}
   else stop(s._music);
  });
 }
 function ensure(slide){
  gestured=true;
  const s=slide&&slide.nodeType?slide:current();
  if(s&&s._music)play(s._music);
 }
 return {sync,ensure};
}
window.PhotoHunt={wheel,board,music:musicInit(),sound:SND};
})();
