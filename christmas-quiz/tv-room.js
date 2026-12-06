'use strict';

async function roomRequest(url, options) {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {status: response.status});
  return data;
}

function shareTVRoom(mode, button, getState, report) {
  let room, pending, sending = false, reconnecting = false, revision = 0;
  const dialog = document.createElement('dialog');
  dialog.className = 'tv-share';
  dialog.innerHTML = `
    <form method="dialog">
      <h2>Share TV link</h2>
      <p>Open this link on the computer connected to the TV. Keep this host tab open to control the game.</p>
      <label>Read-only TV link <input type="url" readonly></label>
      <p role="status"></p>
      <button type="button">Copy link</button>
      <button>Close</button>
    </form>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const status = dialog.querySelector('[role="status"]');
  const copy = dialog.querySelector('[type="button"]');

  function send(state, credentials = {}) {
    return roomRequest('tv-room.php', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Quiz-TV': '1'},
      body: JSON.stringify({
        mode, state, ...credentials,
        timerMs: state?.running ? Math.min(301000, Math.max(0, state.deadline - Date.now())) : null
      })
    });
  }

  async function flush() {
    if (!room || !pending || sending) return;
    sending = true;
    const update = pending;
    pending = null;
    let delay = 0;
    try {
      await send(update.state, {...room, revision: update.revision});
      if (reconnecting) {
        reconnecting = false;
        report('Shared TV reconnected.');
      }
    } catch (error) {
      if (error.status >= 400 && error.status < 500) {
        room = null;
        reconnecting = false;
        report(error.message);
      } else {
        pending ??= update;
        delay = 2000;
        if (!reconnecting) report('Shared TV is reconnecting. Keep this tab open.');
        reconnecting = true;
      }
    } finally {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      sending = false;
      flush();
    }
  }

  function publish(state) {
    // Game state is mutable in Jeopardy. Queue an independent snapshot.
    pending = {state: structuredClone(state), revision: ++revision};
    flush();
  }

  button.addEventListener('click', async () => {
    dialog.showModal();
    if (room) return;
    input.value = '';
    copy.disabled = true;
    button.disabled = true;
    status.textContent = 'Creating TV link…';
    try {
      room = await send(getState());
      const url = new URL(location.pathname, location.origin);
      url.searchParams.set('display', '1');
      url.searchParams.set('room', room.room);
      input.value = url.href;
      copy.disabled = false;
      status.textContent = 'Link ready. It stays available for 24 hours.';
      publish(getState());
    } catch (error) {
      status.textContent = error.status ? error.message : 'Could not create the TV link. Close and try again.';
    } finally {
      button.disabled = false;
    }
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Link copied.';
    } catch {
      input.select();
      status.textContent = 'Copy the selected link to share it.';
    }
  });
  input.addEventListener('click', () => input.select());
  return state => {
    if (room) publish(state);
  };
}

function watchTVRoom(mode, room, render, report) {
  const url = new URL('tv-room.php', location.href);
  url.searchParams.set('mode', mode);
  url.searchParams.set('room', room);
  let revision, disconnected = false;

  async function poll() {
    let delay = 600;
    try {
      const started = performance.now();
      const data = await roomRequest(url);
      if (data.state?.running) {
        const transit = (performance.now() - started) / 2;
        data.state.deadline = Date.now() + data.state.deadline - data.serverTime - transit;
      }
      if (disconnected || data.revision !== revision) {
        report('');
        render(data.state);
        revision = data.revision;
      }
      disconnected = false;
    } catch (error) {
      disconnected = true;
      if (error.status === 400 || error.status === 404) {
        render(null);
        report(error.message);
        return;
      }
      report('TV connection interrupted. Reconnecting…');
      delay = 2000;
    }
    setTimeout(poll, delay);
  }

  poll();
}
