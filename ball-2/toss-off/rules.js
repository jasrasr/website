'use strict';
const button = document.getElementById('fullscreen');
const hint = document.getElementById('screen-hint');
const root = document.documentElement;
function sync() {
  button.textContent = document.fullscreenElement ? 'Exit full screen' : 'Enter full screen';
}
if (document.fullscreenEnabled && root.requestFullscreen && document.exitFullscreen) {
  button.hidden = false;
  document.addEventListener('fullscreenchange', sync);
  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
      hint.textContent = '';
    } catch {
      hint.textContent = 'Full screen is unavailable here. On Windows, try F11.';
    }
    sync();
  });
} else {
  hint.textContent = 'On Windows, press F11 to show this page full screen.';
}
