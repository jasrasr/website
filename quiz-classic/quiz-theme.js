'use strict';

function quizTheme(value) {
  return value === 'christmas' ? 'christmas' : 'year-round';
}

function applyQuizTheme(value) {
  const theme = quizTheme(value);
  if (document.body.dataset.theme === theme) return;
  document.body.dataset.theme = theme;
  const title = theme === 'christmas' ? 'Christmas Trivia' : 'Trivia Night';
  document.querySelector('main > header h1').textContent = title;
  document.title = document.body.classList.contains('jeopardy-theme') ? title + ' — Jeopardy-style' : title;
}

function localQuizDisplayURL() {
  const query = new URLSearchParams({display: '1'});
  if (document.body.dataset.theme === 'christmas') query.set('theme', 'christmas');
  return '?' + query;
}
