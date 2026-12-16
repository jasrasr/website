/*
File Name     : nato-alphabet/converter.js
Author        : Jason Lamb (with help from ChatGPT)
Description   : Client-side phonetic spelling, copy, and clear actions.
Revision      : 1.2.0
Created Date  : 2026-12-16
Modified Date : 2026-12-16
Changelog     :
  Rev 1.2.0 - Record explicitly saved conversions for this tab and export JSON.
  Rev 1.1.0 - Format code word initials and preserve plain-text copying.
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
const status = document.getElementById('tool-status');
const saveButton = document.getElementById('save-entry');
const historyPanel = document.getElementById('session-history');
const historyCount = document.getElementById('history-count');
const historyList = document.getElementById('history-list');
const downloadButton = document.getElementById('download-history');

const historyKey = 'nato-alphabet:session-history';
const savedEntries = loadSavedEntries();

function loadSavedEntries() {
  try {
    const entries = JSON.parse(sessionStorage.getItem(historyKey));
    if (Array.isArray(entries)) {
      return entries.filter(entry =>
        typeof entry?.input === 'string' &&
        typeof entry.output === 'string' &&
        typeof entry.savedAt === 'string'
      );
    }
  } catch {
    // Storage may be unavailable in an embedded browser session.
  }
  return [];
}

function showEntry(entry) {
  const item = document.createElement('li');
  const source = document.createElement('strong');
  source.textContent = entry.input;
  const converted = document.createElement('div');
  converted.textContent = entry.output;
  item.append(source, converted);
  historyList.prepend(item);
}

function updateHistoryCount() {
  historyCount.textContent = '(' + savedEntries.length + ')';
  historyPanel.hidden = savedEntries.length === 0;
}

function updateOutput() {
  const result = document.createDocumentFragment();
  for (const character of input.value) {
    if (result.hasChildNodes()) {
      result.append(' ');
    }
    if (/^[A-Za-z]$/.test(character)) {
      const word = codeWords[character.toUpperCase()];
      const initial = document.createElement('strong');
      initial.textContent = word[0];
      result.append(initial, word.slice(1));
    } else {
      result.append(character);
    }
  }
  output.replaceChildren(result);

  const isEmpty = input.value.length === 0;
  copyButton.disabled = isEmpty;
  clearButton.disabled = isEmpty;
  saveButton.disabled = input.value.trim().length === 0;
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
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = 'Copied to clipboard.';
  } catch {
    output.focus();
    const range = document.createRange();
    range.selectNodeContents(output);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'Copy the selected text using your browser.';
  }
});

saveButton.addEventListener('click', () => {
  const entry = {
    input: input.value,
    output: output.textContent,
    savedAt: new Date().toISOString(),
  };
  savedEntries.push(entry);
  showEntry(entry);
  updateHistoryCount();

  try {
    sessionStorage.setItem(historyKey, JSON.stringify(savedEntries));
    status.textContent = 'Entry saved for this tab.';
  } catch {
    status.textContent = 'Entry saved until this page is reloaded.';
  }
});

downloadButton.addEventListener('click', () => {
  const json = JSON.stringify(savedEntries, null, 2) + '\n';
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nato-alphabet-session.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

savedEntries.forEach(showEntry);
updateHistoryCount();
updateOutput();
