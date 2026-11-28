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
