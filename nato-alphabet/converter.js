/*
File Name     : nato-alphabet/converter.js
Author        : Jason Lamb (with help from ChatGPT)
Description   : Client-side phonetic spelling, copy, and clear actions.
Revision      : 1.0.0
Created Date  : 2026-12-16
Modified Date : 2026-12-16
Changelog     :
  Rev 1.0.0 - Implement live conversion and clipboard handling.
*/
'use strict';

const codeWords = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot',
  G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliet', K: 'Kilo', L: 'Lima',
  M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo',
  S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey',
  X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};

const input = document.getElementById('source-text');
const output = document.getElementById('converted-text');
const copyButton = document.getElementById('copy-output');
const clearButton = document.getElementById('clear-input');
const status = document.getElementById('copy-status');

function updateOutput() {
  output.value = Array.from(input.value, (character) => {
    return /^[A-Za-z]$/.test(character) ? codeWords[character.toUpperCase()] : character;
  }).join(' ');
  copyButton.disabled = output.value.length === 0;
  clearButton.disabled = input.value.length === 0;
  status.textContent = '';
}

input.addEventListener('input', updateOutput);
clearButton.addEventListener('click', () => {
  input.value = '';
  updateOutput();
  input.focus();
});

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = 'Copied to clipboard.';
  } catch {
    output.focus();
    output.select();
    status.textContent = 'Copy the selected text using your browser.';
  }
});

updateOutput();
