// WorldLayer: the real embed loads only when asked, so the page stays light.
export default function embed(root) {
  const stage = root.querySelector('.embed-stage');
  const button = root.querySelector('.embed-load');
  if (!stage || !button) return;
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = button.dataset.embedSrc;
    frame.title = 'WorldLayer: interactive 3D map of the Everest Base Camp trek';
    frame.loading = 'eager';
    frame.allow = 'fullscreen';
    frame.setAttribute('allowfullscreen', '');
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    stage.classList.add('is-loading');
    button.disabled = true;
    button.querySelector('span:last-child').textContent = 'Loading terrain…';
    frame.addEventListener('load', () => {
      stage.classList.remove('is-loading');
      stage.classList.add('is-live');
      setTimeout(() => { button.remove(); stage.querySelector('img')?.remove(); }, 700);
    }, {once: true});
    stage.append(frame);
  }, {once: true});
}
