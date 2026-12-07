'use strict';

function fitTVDisplay() {
  const main = document.querySelector('main');
  const viewport = document.body;
  const fit = () => {
    // Transforms preserve the natural layout dimensions used to calculate the next scale.
    const scale = Math.min(1, viewport.clientHeight / main.offsetHeight);
    main.style.setProperty('--tv-scale', scale);
    return scale;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(main);
  observer.observe(viewport);
  return fit;
}
