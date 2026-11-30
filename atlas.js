const flight = document.querySelector('.flight');
const deck = flight.querySelector('.deck');
const host = flight.querySelector('.volume');
const controls = flight.querySelector('.flight-controls');
const buttons = [...controls.querySelectorAll('.stops button')];
const pause = controls.querySelector('.pause');
const progressBar = controls.querySelector('.travel-track i');
const labels = host.querySelector('.probes');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const smallHeight = matchMedia('(max-height:610px)');
const narrow = matchMedia('(max-width:760px)');
const header = document.querySelector('.atlas-mast');
const stages = [
  {name:'INPUT', nodes:[['프로필','profile.html'],['작업 방식','profile.html#method']]},
  {name:'HIDDEN', nodes:[['ML 프로젝트','#ml'],['DE 프로젝트','#de'],['대회·학술','#honors']]},
  {name:'OUTPUT', nodes:[['Strata Local LLM','https://github.com/jinsan02/strata-local-llm#readme'],['AI Agent 행동 예측','https://github.com/jinsan02/2026-ai-sw-digital-competition-ai-track#readme'],['Qwen LLMOps','https://github.com/jinsan02/qwen-llmops#readme'],['KoTokenLab','https://github.com/jinsan02/kotokenlab#readme'],['Chicago Food Inspections','https://github.com/encore-ai-campus/mlo-03-p2-team2#readme'],['다락큐브','https://github.com/encore-ai-campus/mlo-03-p1-team4#readme']]}
];
const outputLinks = flight.querySelector('.output-links');
for (const [name, href] of stages[2].nodes) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = name;
  outputLinks.append(link);
}
const chapterPositions = [0,.52,1];
const clamp = v => Math.max(0,Math.min(1,v));
let scene, stage=-1, progress=0, paused=false, frame=0, visible=true, previous=0, time=0;
let mouseX=0, mouseY=0, targetX=0, targetY=0;
let viewHeight=0, travel=0, start=0;
let hostWidth=0, linkWidths=[], lastCamera='';

// Phones get no pinned scroll: the layers change only from the buttons, so a flick never skips past them.
function scrollFlight() {return !motion.matches && !smallHeight.matches && !narrow.matches;}
function invalidate() {
  if (!frame && !document.hidden && visible) frame=requestAnimationFrame(render);
}
function syncSize() {
  const sticky = getComputedStyle(header).position === 'sticky';
  start=flight.getBoundingClientRect().top + window.scrollY - (sticky ? header.offsetHeight : 0);
  travel=Math.max(1,flight.offsetHeight - deck.offsetHeight);
  viewHeight=host.clientHeight;
  hostWidth=host.clientWidth;
  linkWidths=[];lastCamera='';
  scene?.resize();
  syncScroll();
}
function syncScroll() {
  if (scrollFlight()) progress=clamp((window.scrollY-start)/travel);
  invalidate();
}
function showStage(next) {
  stage=next;
  const data=stages[next];
  flight.dataset.stage=data.name;
  labels.replaceChildren();
  data.nodes.forEach(([name,href],index)=>{
    const probe=document.createElement('a');
    probe.href=href;probe.textContent=name;probe.dataset.port=String(index);
    probe.className='probe';
    labels.append(probe);
  });
  linkWidths=[];lastCamera='';
  scene?.select(next,-1);
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===next)));
}
function pinLabels() {
  const placed=[];
  const compact=window.innerWidth<=760;
  const left=host.getBoundingClientRect().left;
  if(!linkWidths.length) linkWidths=[...labels.children].map(link=>link.offsetWidth);
  for (const [i,link] of [...labels.children].entries()) {
    const p=scene.project(stage,i);
    // Hide overlapping labels; the portfolio sections remain available below the scene.
    const w=linkWidths[i];
    const inside=p.visible && p.x+left>w/2+8 && p.x+left<document.documentElement.clientWidth-w/2-8 &&
      p.x>w/2 && p.x<hostWidth-w/2 &&
      p.y>viewHeight*(compact?.20:.13) && p.y<viewHeight*(compact?.76:.88) &&
      (compact || p.x>hostWidth*.15);
    const clash=placed.some(other=>Math.abs(other.y-p.y)<48 && Math.abs(other.x-p.x)<(w+other.w)/2+8);
    link.style.visibility=inside && !clash ? 'visible':'hidden';
    if (inside && !clash) {
      link.style.left=p.x.toFixed(1)+'px';link.style.top=p.y.toFixed(1)+'px';
      placed.push({x:p.x,y:p.y,w});
    }
  }
}
function render(now) {
  frame=0;
  if (!visible || document.hidden || !scene) {previous=0;return;}
  const animate=!paused && !motion.matches;
  if (animate && previous) time+=Math.min((now-previous)/1000,.06);
  previous=now;
  mouseX=animate ? mouseX+(targetX-mouseX)*.14 : 0;
  mouseY=animate ? mouseY+(targetY-mouseY)*.14 : 0;
  const next=progress<.28 ? 0 : progress<.75 ? 1 : 2;
  if(next!==stage) showStage(next);
  scene.draw(progress,time,mouseX,mouseY);
  const cameraKey=[progress.toFixed(5),mouseX.toFixed(3),mouseY.toFixed(3)].join('|');
  if(lastCamera!==cameraKey) {pinLabels();lastCamera=cameraKey;}
  progressBar.style.transform='scaleX('+String(.015+.985*progress)+')';
  if(animate) invalidate();
}
function choose(i,smooth) {
  if(scrollFlight()) {
    window.scrollTo({top:start + chapterPositions[i]*travel,behavior:smooth?'smooth':'instant'});
    if(smooth) return;
  }
  progress=chapterPositions[i];invalidate();
}
function syncMotion() {
  pause.hidden=motion.matches;
  syncSize();
}
function stopScene() {
  if(frame) cancelAnimationFrame(frame);
  frame=0; scene?.dispose(); scene=null;
  controls.hidden=true;labels.replaceChildren();
  flight.classList.remove('live');host.classList.remove('has-gl');
}

async function startScene() {
  try {
    const {createScene}=await import('./network-scene.js');
    scene=createScene(host);
    flight.classList.add('live');controls.hidden=false;
    syncMotion();
    scene.draw(progress,0,0,0);
    host.classList.add('has-gl');
  } catch(error) {
    stopScene();
    console.info('3D 미리보기 이미지를 표시합니다.',error.message);
    return;
  }

  buttons.forEach((button,i)=>button.addEventListener('click',event=>choose(i,event.detail>0 && !paused)));
  pause.addEventListener('click',()=>{
    paused=!paused;
    pause.setAttribute('aria-pressed',String(paused));
    pause.setAttribute('aria-label',paused?'신호 애니메이션 재생':'신호 애니메이션 일시 정지');
    pause.firstElementChild.textContent=paused?'▶':'Ⅱ';
    previous=0;invalidate();
  });
  host.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse' || paused || motion.matches) return;
    const rect=host.getBoundingClientRect();
    targetX=2*(event.clientX-rect.left)/rect.width-1;
    targetY=1-2*(event.clientY-rect.top)/rect.height;invalidate();
  });
  host.addEventListener('pointerleave',()=>{targetX=targetY=0;invalidate();});
  for(const eventName of ['pointerover','focusin','pointerout','focusout']) {
      labels.addEventListener(eventName,event=>{
        const entering=eventName==='pointerover' || eventName==='focusin';
        const link=(entering ? event.target : event.relatedTarget)?.closest?.('[data-port]');
        scene?.select(stage,link ? Number(link.dataset.port) : -1);
        invalidate();
      });
  }
  host.querySelector('canvas').addEventListener('webglcontextlost',stopScene,{once:true});
  addEventListener('scroll',syncScroll,{passive:true});
  addEventListener('resize',syncSize);
  motion.addEventListener('change',syncMotion);
  smallHeight.addEventListener('change',syncSize);
  narrow.addEventListener('change',syncSize);
  document.addEventListener('visibilitychange',()=>{previous=0;invalidate();});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;previous=0;invalidate();
  }).observe(deck);
  invalidate();
}
startScene();
