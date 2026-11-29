'use strict';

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

// Each block rises in once as it enters: heading, then text, then picture. Content is visible without script.
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const groups = [
    ['.section-head','h2,p'],
    ['.track-group','h3,.cards>li'],
    ['.honors','.cards>li'],
    ['.reader-heading','h1,.lede,.folio'],
    ['.reader .story,.reader .essay','h2,p,.finding,.evaluation,.links'],
    ['.reader .media','figure'],
    ['.timeline,.route-list,.profile-facts',':scope>*']
  ];
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (preference.matches) continue;
      [...entry.target.querySelectorAll(entry.target.dataset.rise)].slice(0,12).forEach((el,i)=>el.animate([
        {opacity:0,transform:'translateY(24px)'},
        {opacity:1,transform:'none'}
      ], {duration:620,delay:i*75,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'}));
    }
  }, {threshold:.12});
  for (const [root,parts] of groups) document.querySelectorAll(root).forEach(el=>{
    if (el.closest('.flight')) return;
    el.dataset.rise=parts;observer.observe(el);
  });
}

// Use the reading position, including direct hash arrivals, to mark the active section.
const chapters = [...document.querySelectorAll('.casebook[id]')];
if (chapters.length) {
  const nav = document.querySelector('.site-header');
  const sectionLinks = chapters.map(el=>nav.querySelector('a[href="#'+el.id+'"]'));
  let pending=false;
  function markChapter() {
    pending=false;
    const guide=nav.offsetHeight+Math.min(150,innerHeight*.18);
    let active=-1;
    chapters.forEach((el,i)=>{if(el.getBoundingClientRect().top<=guide) active=i;});
    if (innerHeight+scrollY>=document.documentElement.scrollHeight-2) active=chapters.length-1;
    sectionLinks.forEach((link,i)=>{
      if(i===active) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function scheduleMark(){if(!pending){pending=true;requestAnimationFrame(markChapter);}}
  addEventListener('scroll',scheduleMark,{passive:true});
  addEventListener('resize',scheduleMark);
  addEventListener('pageshow',scheduleMark);
  markChapter();
}

const preview = document.querySelector('#project-preview');
if (preview && typeof preview.showModal === 'function') {
  const evidence = {
    'strata.html': ['strata-local-llm', 'F1-최종-평가', '과제별 평가 결과'],
    'qwen.html': ['qwen-llmops', 'Portfolio-Guide#데이터-흐름', 'Redis 피드백 흐름'],
    'kotokenlab.html': ['kotokenlab', 'Portfolio-Guide#검증-결과와-범위', '토큰 감소와 품질 차이']
  };
  let trigger;
  for (const card of document.querySelectorAll('#directory a.card')) {
    card.setAttribute('aria-haspopup', 'dialog');
    card.querySelector('.go').textContent = '요약 보기';
    card.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = card;
      const item = evidence[card.getAttribute('href')];
      const repo = item ? 'https://github.com/jinsan02/' + item[0] : card.href;
      const guide = preview.querySelector('.preview-guide');
      guide.href = repo + '/wiki/' + (item ? item[1] : repo.includes('encore-ai-campus') ? '' : 'Portfolio-Guide');
      guide.textContent = (item ? item[2] : '프로젝트 Wiki') + ' ↗';
      preview.querySelector('.preview-repo').href = repo;
      preview.querySelector('h2').textContent = card.querySelector('.card-title').textContent;
      preview.querySelector('#preview-summary').textContent = card.querySelector('.card-text').textContent;
      preview.querySelector('.preview-result').textContent = card.querySelector('.hook').textContent + ' · ' + card.querySelector('.hook-note').textContent;
      preview.showModal();
    });
  }
  preview.addEventListener('click', event => {
    const box = preview.getBoundingClientRect();
    if (event.target === preview && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) preview.close();
  });
  preview.addEventListener('close', () => trigger?.focus({preventScroll:true}));
}
