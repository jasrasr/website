'use strict';

const quizRoomEndpoint = new URL('tv-room.php', document.currentScript.src);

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

function postTVRoom(payload) {
  return roomRequest(quizRoomEndpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Quiz-TV': '1'},
    body: JSON.stringify(payload)
  });
}

function tvRoomURL(room) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('display', '1');
  url.searchParams.set('room', room);
  return url.href;
}

function copyTVLink(button, input, status) {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Link copied.';
    } catch {
      input.select();
      status.textContent = 'Copy the selected link to share it.';
    }
  });
  input.addEventListener('click', () => input.select());
}

function recoveryKey(room) {
  return 'christmas-quiz.pending-host.' + room;
}

function recoverHostUpdate(room) {
  try {
    return JSON.parse(localStorage.getItem(recoveryKey(room)));
  } catch {
    return null;
  }
}

function timerMilliseconds(mode, state) {
  const limit=mode==='jeopardy'&&state?.active?.final?601000:301000;
  return state?.running?Math.min(limit,Math.max(0,state.deadline-Date.now())):null;
}

function shareTVRoom(mode, button, getState, report) {
  let room, pending, checkpoint, recoverable = false, sending = false, reconnecting = false, revision = 0;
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
    return postTVRoom({
      mode, state, theme:document.body.dataset.theme, ...credentials,
      timerMs: timerMilliseconds(mode,state)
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
      if (recoverable) {
        try {
          const local=recoverHostUpdate(room.room);
          if(local?.hostKey===room.hostKey&&local.revision<=update.revision) {
            localStorage.removeItem(recoveryKey(room.room));
          }
        } catch {}
      }
      if (checkpoint && update.revision >= checkpoint.revision) {
        checkpoint.feedback('Progress saved.');
        checkpoint=null;
      }
      if (reconnecting) {
        reconnecting = false;
        report('Shared TV reconnected.');
      }
    } catch (error) {
      if (error.status >= 400 && error.status < 500) {
        checkpoint?.feedback(error.message);
        checkpoint=null;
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

  function publish(state,feedback) {
    // Game state is mutable in Jeopardy. Queue an independent snapshot.
    pending = {state: structuredClone(state), revision: ++revision};
    let stored=false;
    if(recoverable){
      try {
        localStorage.setItem(recoveryKey(room.room),JSON.stringify({...pending,hostKey:room.hostKey}));
        stored=true;
      } catch {}
    }
    if(feedback){
      checkpoint={revision,feedback};
      feedback(stored?'Saved on this device. Syncing…':'Saving progress…');
    }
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
      input.value = tvRoomURL(room.room);
      copy.disabled = false;
      status.textContent = 'Link ready. It stays available for 24 hours.';
      publish(getState());
    } catch (error) {
      status.textContent = error.status ? error.message : 'Could not create the TV link. Close and try again.';
    } finally {
      button.disabled = false;
    }
  });

  copyTVLink(copy, input, status);
  return {
    publish(state) {
      if (room) publish(state);
    },
    checkpoint(state,feedback) {
      if(room)publish(state,feedback);
      else feedback('Open the private host link again to recover the game.');
    },
    editCredentials() {
      if(!room||pending||sending)throw Error('Wait for the current move to sync before editing.');
      return room;
    },
    adopt(session) {
      recoverable=mode==='jeopardy';
      room = {room: session.room, hostKey: session.hostKey};
      revision = session.revision;
      input.value = tvRoomURL(room.room);
      copy.disabled = false;
      status.textContent = 'Link ready. Use the same TV link you received when you saved this game.';
    }
  };
}

function usePrivateHostLayout() {
  if (document.body.classList.contains('private-host')) return;
  const details = document.createElement('details');
  details.className = 'host-options';
  const summary = document.createElement('summary');
  summary.textContent = 'Host options';
  details.append(summary, document.getElementById('navigation'));
  document.querySelector('main > footer').before(details);
  document.body.classList.add('private-host');
}

function savedTVSetup(mode, saveButton, readSetup, startGame, sharedTV, resumeGame, editGame) {
  const dialog = document.createElement('dialog');
  dialog.className = 'tv-share';
  dialog.innerHTML = `
    <form method="dialog">
      <h2>Saved game setup</h2>
      <p>Open the TV link on the display computer. Open the private host link on your phone to start and control the game.</p>
      <label>TV link <input type="url" readonly></label>
      <button type="button" disabled>Copy TV link</button>
      <label>Private host link <input type="url" readonly></label>
      <button type="button" disabled>Copy private host link</button>
      <p role="status"></p>
      <button>Close</button>
    </form>`;
  document.body.append(dialog);
  const [tvInput, hostInput] = dialog.querySelectorAll('input');
  const [tvCopy, hostCopy] = dialog.querySelectorAll('button[type="button"]');
  const status = dialog.querySelector('[role="status"]');
  copyTVLink(tvCopy, tvInput, status);
  copyTVLink(hostCopy, hostInput, status);

  saveButton.addEventListener('click', async () => {
    tvInput.value = hostInput.value = '';
    tvCopy.disabled = hostCopy.disabled = true;
    status.textContent = 'Saving game setup…';
    dialog.showModal();
    saveButton.disabled = true;
    try {
      const setup = readSetup();
      const {room, setupKey} = await postTVRoom({mode, action: 'save', setup});
      tvInput.value = tvRoomURL(room);
      const hostURL = new URL(location.pathname, location.origin);
      hostURL.hash = new URLSearchParams({savedGame: room, setupKey}).toString();
      hostInput.value = hostURL.href;
      tvCopy.disabled = hostCopy.disabled = false;
      status.textContent = 'Saved for 30 days. Keep the private host link for yourself.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saveButton.disabled = false;
    }
  });

  const saved = new URLSearchParams(location.hash.slice(1));
  if (!saved.has('savedGame')) return;
  const launch = document.createElement('dialog');
  launch.className = 'tv-share';
  launch.innerHTML = `
    <form method="dialog">
      <h2>Start saved game</h2>
      <p>Start from the saved setup and take control of its TV display. This restarts any game already using that TV link.</p>
      <p role="status"></p>
      <button type="button">Start saved game</button>
      <button type="button" id="resumeSaved" hidden>Resume saved game</button>
      <button type="button" id="editSetupLink" hidden>Edit saved board</button>
      <button>Cancel</button>
    </form>`;
  document.body.append(launch);
  const start = launch.querySelector('[type="button"]');
  const launchStatus = launch.querySelector('[role="status"]');
  const resume=launch.querySelector('#resumeSaved');
  resume.hidden=!resumeGame;
  const edit=launch.querySelector('#editSetupLink');
  edit.hidden=!editGame;
  const privateLink={room:saved.get('savedGame'),setupKey:saved.get('setupKey')};
  if(editGame)edit.addEventListener('click',()=>editGame(privateLink,false));
  async function openSaved(resuming) {
    start.disabled=resume.disabled=edit.disabled=true;
    launchStatus.textContent=resuming?'Recovering progress…':'Loading saved setup…';
    const recovery=resuming?recoverHostUpdate(privateLink.room):null;
    if(recovery)recovery.timerMs=timerMilliseconds(mode,recovery.state);
    try {
      const session = await postTVRoom({
        mode, action: resuming?'resume':'launch', ...privateLink, recovery
      });
      sharedTV.adopt(session);
      usePrivateHostLayout();
      if(resuming)resumeGame(session);
      else startGame(session.setup);
      launch.close();
    } catch (error) {
      launchStatus.textContent=error.status?error.message:'Could not reach the game. Check your connection and try again.';
    } finally {
      start.disabled=resume.disabled=edit.disabled=false;
    }
  }
  start.addEventListener('click',()=>openSaved(false));
  resume.addEventListener('click',()=>openSaved(true));
  launch.showModal();
}

function watchTVRoom(mode, room, render, report) {
  const url = new URL(quizRoomEndpoint);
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
        render(data.state,data.theme);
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
