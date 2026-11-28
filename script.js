'use strict';

function enableAtlas(map) {
  const svg = map.querySelector('.fibres');
  const nodes = new Map([...map.querySelectorAll('[data-node]')].map(a => [a.dataset.node, a]));
  const directory = document.querySelector('#directory');
  const switcher = document.querySelector('.view-switch');
  const replay = document.querySelector('.replay');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tones = { ai: '#b9a3ff', data: '#77e2d6', competition: '#ffc68d' };
  const destinations = { ai: ['strata', 'qwen', 'kotokenlab'], data: ['chicago', 'darak'], competition: ['awards'] };
  const edges = Object.entries(destinations).flatMap(([field, projects]) => [
    ...['profile', 'method'].map(start => ({ start, end: field, field, input: true })),
    ...projects.map(end => ({ start: field, end, field, input: false }))
  ]);
  const ns = 'http://www.w3.org/2000/svg';
  let bundles = [];
  let selected = '';
  let frame = 0;
  let introPlayed = false;
  let lastLayout = '';
  const journey = map.closest('.journey');
  const caption = journey.querySelector('.scroll-caption');
  const captions = ['소개 · 아래로 스크롤해 분야를 살펴보세요.', '분야 · 두 소개 노드에서 세 분야로 신호가 이어집니다.', '작업 기록 · 노드를 눌러 프로젝트나 수상 내역을 여세요.'];
  let scrollFrame = 0;
  function updateJourney() {
    scrollFrame = 0;
    const enabled = !motion.matches && !map.hidden && innerHeight >= 620;
    journey.classList.toggle('scroll-enabled', enabled);
    caption.hidden = !enabled;
    if (!enabled) { delete map.dataset.stage; return; }
    const distance = Math.max(1, journey.offsetHeight - journey.firstElementChild.offsetHeight);
    const progress = Math.max(0, -journey.getBoundingClientRect().top / distance);
    const stage = progress < .18 ? 0 : progress < .59 ? 1 : 2;
    if (map.dataset.stage === String(stage)) return;
    map.dataset.stage = String(stage);
    caption.textContent = captions[stage];
    if (!selected) {
      stopSignals();
      if (stage > 0) playSignals(bundles.filter(edge => edge.input === (stage === 1)));
    }
  }
  function queueJourney() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateJourney);
  }

  function element(tag, attrs) {
    const item = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
    return item;
  }

  // Offset strands around the same tapered centreline. Both ends meet actual DOM targets.
  function fibrePath(a, b, phase, spread) {
    const points = [];
    for (let step = 0; step <= 42; step++) {
      const t = step / 42;
      const smooth = t*t*(3-2*t);
      const taper = Math.sin(Math.PI*t);
      const orbit = phase + t*Math.PI*1.65;
      const x = a.x + (b.x-a.x)*t + Math.sin(orbit)*spread*.21*taper;
      const y = a.y + (b.y-a.y)*smooth + Math.cos(orbit)*spread*taper;
      points.push((step ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2));
    }
    return points.join(' ');
  }

  function paint() {
    frame = 0;
    if (map.hidden) return;
    const box = map.getBoundingClientRect();
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    const centers = new Map();
    nodes.forEach((link, id) => {
      const rect = link.querySelector('.bead').getBoundingClientRect();
      centers.set(id, { x: rect.x-box.x+rect.width/2, y: rect.y-box.y+rect.height/2 });
    });
    const layout = JSON.stringify([box.width,box.height,...centers.values()]);
    if (layout === lastLayout) return;
    lastLayout = layout;
    stopSignals();
    const drawing = document.createDocumentFragment();
    bundles = edges.map(edge => {
      const a = centers.get(edge.start), b = centers.get(edge.end);
      const color = tones[edge.field];
      const group = element('g', { class:'bundle '+(edge.input?'upstream':'downstream'), fill:'none', stroke:color });
      const center = fibrePath(a,b,0,0);
      const spread = Math.min(34, Math.max(6, (b.x-a.x)*.115));
      group.append(element('path', { d:center, 'stroke-width':spread*1.15, opacity:'.028' }));
      const count = edge.input ? 16 : 13;
      for (let i=0; i<count; i++) {
        group.append(element('path', {
          d:fibrePath(a,b,i/count*Math.PI*2,spread), 'stroke-width':i%4===0?1:.65,
          opacity:i%4===0?.58:.24
        }));
      }
      group.append(element('path',{d:center,'stroke-width':1,opacity:'.5'}));
      const pulse = element('path',{d:center,pathLength:1,'stroke-dasharray':'.065 1.1','stroke-dashoffset':'.075','stroke-width':2.8,'stroke-linecap':'round',stroke:'#fff7ee',opacity:0});
      group.append(pulse); drawing.append(group);
      return {...edge,group,pulse};
    });
    svg.replaceChildren(drawing);
    highlight(selected, false);
    if (!introPlayed) {
      introPlayed = true;
      if (!selected) playSignals(bundles);
    }
  }

  function stopSignals() {
    if (window.anime) window.anime.remove([...bundles.map(edge => edge.pulse),...map.querySelectorAll('.halo')]);
    bundles.forEach(edge => edge.pulse.setAttribute('opacity','0'));
    map.querySelectorAll('.halo').forEach(halo=>{halo.style.opacity='0';});
  }
  function playSignals(routes) {
    if (!window.anime || motion.matches || document.hidden || !routes.length) return;
    for (const route of routes) {
      window.anime({
        targets:route.pulse, strokeDashoffset:[.075,-1], opacity:[{value:1,duration:90},{value:1,duration:540},{value:0,duration:150}],
        duration:780, delay:route.input?0:440, easing:'easeInOutSine'
      });
    }
    const stops = new Map();
    routes.forEach(edge=>{
      stops.set(edge.start,edge.input?0:440);
      stops.set(edge.end,edge.input?440:900);
    });
    stops.forEach((delay,id)=>window.anime({
      targets:nodes.get(id).querySelector('.halo'),scale:[.84,1.85],
      opacity:[{value:.85,duration:100},{value:0,duration:400}],
      duration:500,delay,easing:'easeOutCubic'
    }));
  }
  function highlight(id, animate) {
    selected=id;
    const direct=bundles.filter(edge => edge.start===id || edge.end===id);
    const fields=new Set(direct.map(edge => edge.field));
    const isOrigin=id==='profile' || id==='method';
    const route=bundles.filter(edge => {
      if (!id) return false;
      if (edge.start===id || edge.end===id) return true;
      return fields.has(edge.field) && (isOrigin ? !edge.input : edge.input);
    });
    const active=new Set(route);
    const connected=new Set(route.flatMap(edge=>[edge.start,edge.end]));
    for (const edge of bundles) {
      edge.group.classList.toggle('dormant',Boolean(id)&&!active.has(edge));
      edge.group.classList.toggle('selected',active.has(edge));
    }
    nodes.forEach((node,key)=>node.classList.toggle('lit',Boolean(id)&&connected.has(key)));
    if (animate) { stopSignals(); playSignals(route); }
  }
  function schedulePaint() {
    if (!frame) frame=requestAnimationFrame(paint);
  }
  function updateFromFocus() {
    const focus=document.activeElement?.closest('[data-node]');
    highlight(focus?.dataset.node || '', true);
  }
  nodes.forEach((link,id)=>{
    const halo=document.createElement('span');
    halo.className='halo'; link.querySelector('.bead').append(halo);
    link.addEventListener('pointerenter', event=>{if(event.pointerType!=='touch') highlight(id,true);});
    link.addEventListener('pointerleave', event=>{if(event.pointerType!=='touch') updateFromFocus();});
    link.addEventListener('focus',()=>highlight(id,true));
    link.addEventListener('blur',()=>highlight('',true));
  });
  function changeView(mode) {
    const list=mode==='list';
    stopSignals(); map.hidden=list; directory.hidden=!list;
    updateJourney();
    syncReplay();
    switcher.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.view===mode)));
    if (!list) schedulePaint();
  }
  switcher.hidden=false;
  switcher.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>changeView(btn.dataset.view)));
  function syncReplay() { replay.hidden=map.hidden || motion.matches || !window.anime; }
  replay.addEventListener('click',()=>{highlight('',false);stopSignals();playSignals(bundles);});
  syncReplay();
  motion.addEventListener('change',()=>{stopSignals();syncReplay();});
  motion.addEventListener('change',queueJourney);
  window.addEventListener('scroll',queueJourney,{passive:true});
  window.addEventListener('resize',queueJourney);
  updateJourney();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSignals();});
  if (window.ResizeObserver) new ResizeObserver(schedulePaint).observe(map);
  window.addEventListener('resize',schedulePaint);
  document.fonts?.ready.then(schedulePaint);
  schedulePaint();
}

const atlas=document.querySelector('#network');
if (atlas) enableAtlas(atlas);

const scores = {
  all: ['68 / 90회 통과','30과제 × 3회',68/90,'서로 다른 과제 68개를 푼 수치는 아닙니다.'],
  fix: ['34 / 36회 통과','버그 보고·실패 테스트 수정',34/36,'같은 최종 평가에 포함된 과제 유형의 부분 집합입니다.'],
  test: ['5 / 12회 통과','테스트 작성',5/12,'같은 최종 평가의 부분 집합입니다. 위임할 작업을 구분한 근거입니다.']
};
const choices=[...document.querySelectorAll('[data-score]')];
choices.forEach(button=>button.addEventListener('click',()=>{
  const [title,detail,ratio,note]=scores[button.dataset.score];
  choices.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  const strong=document.createElement('strong');
  strong.textContent=title;
  document.querySelector('#score').replaceChildren(strong,document.createTextNode(' · '+detail));
  document.querySelector('#bar').style.width=ratio*100+'%';
  document.querySelector('#score-note').textContent=note;
}));
