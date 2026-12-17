/*
File Name     : nato-alphabet/converter.js
Author        : Jason Lamb (with help from ChatGPT)
Description   : Client-side phonetic spelling, copy, and clear actions.
Revision      : 1.4.3
Created Date  : 2026-12-16
Modified Date : 2026-12-17
Changelog     :
  Rev 1.4.3 - Format JSON export timestamps locally without changing UTC storage.
  Rev 1.4.0 - Switch the initial style without changing conversion or history data.
  Rev 1.3.0 - Automatically save completed conversions and restore prior entries from the backend.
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
const initialStyle = document.getElementById('initial-style');
const copyButton = document.getElementById('copy-output');
const clearButton = document.getElementById('clear-input');
const status = document.getElementById('tool-status');
const historyPanel = document.getElementById('session-history');
const historyCount = document.getElementById('history-count');
const historyList = document.getElementById('history-list');
const historyStatus = document.getElementById('history-status');
const downloadButton = document.getElementById('download-history');

const historyKey = 'nato-alphabet:session-history';
const sessionKey = 'nato-alphabet:session-token';
const byteCounter = new TextEncoder();
const sessionToken = loadSessionToken();
let savedEntries = loadSavedEntries();
let saveTimer;
let restoring = Boolean(sessionToken);
let syncing = false;

function randomHex(length) {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

function loadSessionToken() {
  try {
    const stored = sessionStorage.getItem(sessionKey);
    if (stored && /^[a-f0-9]{64}$/.test(stored)) return stored;

    const token = randomHex(32);
    sessionStorage.setItem(sessionKey, token);
    return token;
  } catch {
    return null;
  }
}

function loadSavedEntries() {
  try {
    const entries = JSON.parse(sessionStorage.getItem(historyKey));
    if (Array.isArray(entries)) {
      return entries.filter(entry =>
        typeof entry?.input === 'string' &&
        typeof entry.output === 'string' &&
        typeof entry.savedAt === 'string'
      ).map(entry => ({
        id: /^[a-f0-9]{32}$/.test(entry.id) ? entry.id : randomHex(16),
        input: entry.input,
        output: entry.output,
        savedAt: entry.savedAt,
        serverSaved: entry.serverSaved === true,
      }));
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

function cacheHistory() {
  try {
    sessionStorage.setItem(historyKey, JSON.stringify(savedEntries));
  } catch {
    // Keep this page's history usable if browser storage is unavailable.
  }
}

async function historyRequest(options = {}) {
  const response = await fetch('./history.php', {
    ...options,
    cache: 'no-store',
    credentials: 'omit',
    headers: { 'X-Nato-Session': sessionToken, 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new Error('Server history is unavailable.');
  return (await response.json()).data;
}

async function restoreHistory() {
  try {
    const { entries } = await historyRequest();
    const combined = new Map(savedEntries.map(entry => [entry.id, entry]));
    for (const entry of entries) {
      combined.set(entry.id, { ...entry, serverSaved: true });
    }
    savedEntries = [...combined.values()].sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    historyList.replaceChildren();
    savedEntries.forEach(showEntry);
    updateHistoryCount();
    cacheHistory();
  } catch {
    historyStatus.textContent = 'Server history is unavailable. This tab can still keep entries.';
  } finally {
    restoring = false;
  }
  syncHistory();
}

async function syncHistory() {
  if (!sessionToken || restoring || syncing) return;
  syncing = true;
  let didSave = false;
  try {
    for (const entry of savedEntries) {
      if (entry.serverSaved || !fitsServerHistory(entry)) continue;
      const { id, input, output, savedAt } = entry;
      await historyRequest({
        method: 'POST',
        body: JSON.stringify({ id, input, output, savedAt }),
        keepalive: true,
      });
      entry.serverSaved = true;
      didSave = true;
      cacheHistory();
    }
    if (savedEntries.some(entry => !fitsServerHistory(entry))) {
      historyStatus.textContent = 'Long conversions are kept in this tab and included in the JSON download.';
    } else if (didSave) {
      historyStatus.textContent = '';
    }
  } catch {
    historyStatus.textContent = 'Server save unavailable. Your entries are still available in this tab.';
  } finally {
    syncing = false;
  }
}

function fitsServerHistory({ input, output }) {
  return byteCounter.encode(input).length <= 2048 && byteCounter.encode(output).length <= 20000;
}

function saveCurrentConversion() {
  clearTimeout(saveTimer);
  const previous = savedEntries.at(-1);
  if (!input.value.trim() || previous?.input === input.value) return;

  const entry = {
    id: randomHex(16),
    input: input.value,
    output: output.textContent,
    savedAt: new Date().toISOString(),
    serverSaved: false,
  };
  savedEntries.push(entry);
  showEntry(entry);
  updateHistoryCount();
  cacheHistory();

  if (sessionToken) {
    syncHistory();
  } else {
    historyStatus.textContent = 'Browser storage is unavailable. Entries are kept until this page reloads.';
  }
}

function updateOutput() {
  const result = document.createDocumentFragment();
  for (const character of input.value) {
    if (result.hasChildNodes()) {
      result.append(' ');
    }
    if (/^[A-Za-z]$/.test(character)) {
      const word = codeWords[character.toUpperCase()];
      const initial = document.createElement('span');
      initial.className = 'codeword-initial';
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
  status.textContent = '';
}

input.addEventListener('input', () => {
  updateOutput();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveCurrentConversion, 1000);
});
input.addEventListener('change', saveCurrentConversion);
initialStyle.addEventListener('change', () => {
  output.dataset.initialStyle = initialStyle.value;
});
window.addEventListener('pagehide', saveCurrentConversion);
window.addEventListener('online', syncHistory);
clearButton.addEventListener('click', () => {
  saveCurrentConversion();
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

function formatLocalTimestamp(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;

  const offset = -date.getTimezoneOffset();
  const local = new Date(date.getTime() + offset * 60_000).toISOString().slice(0, -1);
  const minutes = Math.abs(offset);
  const pad = (part) => String(part).padStart(2, '0');
  return `${local}${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

downloadButton.addEventListener('click', () => {
  const entries = savedEntries.map(({ input, output, savedAt }) => ({
    input,
    output,
    savedAt: formatLocalTimestamp(savedAt),
  }));
  const json = JSON.stringify(entries, null, 2) + '\n';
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
cacheHistory();
if (sessionToken) restoreHistory();
