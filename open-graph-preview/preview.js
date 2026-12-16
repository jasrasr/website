const preview = document.querySelector('[data-image]');

if (preview?.dataset.image) {
  try {
    const url = new URL(preview.dataset.image, preview.dataset.base);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      const image = new Image();
      image.alt = preview.dataset.alt;
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('load', () => preview.replaceChildren(image), { once: true });
      image.src = url.href;
    }
  } catch {
    // Keep the placeholder when the page declares an invalid image URL.
  }
}
