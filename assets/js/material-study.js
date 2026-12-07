// This eight-second study opens over four seconds and closes on the return.
function setupDroplets() {
  const study = document.querySelector('.material-study');
  const stage = study.querySelector('.material-stage');
  const video = study.querySelector('video');
  const controls = study.querySelector('.motion-controls');
  const toggle = controls.querySelector('button');
  const slider = controls.querySelector('input');
  const toggleLabel = toggle.querySelector('span');
  if (![...video.querySelectorAll('source')].some(source => video.canPlayType(source.type))) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection?.saveData;
  const openingSeconds = 4;
  let wantsPlayback = !reduced.matches && !saveData;
  let inView = false;
  let queuedSeparation = null;
  let drag = null;

  function updateButton() {
    const playing = !video.paused;
    const label = playing ? 'Pause motion' : 'Play motion';
    toggle.classList.toggle('is-playing', playing);
    toggleLabel.textContent = toggle.title = label;
  }

  function updatePlayback() {
    if (!wantsPlayback || !inView || document.hidden) {
      video.pause();
      return;
    }
    video.play().catch(error => {
      // An interrupted play request is normal when scrolling or scrubbing.
      if (error.name !== 'AbortError') wantsPlayback = false;
      updateButton();
    });
  }

  function seek(value) {
    wantsPlayback = false;
    video.pause();
    slider.value = value;
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      video.currentTime = openingSeconds * Number(value) / 100;
      queuedSeparation = null;
    } else {
      if (queuedSeparation === null) video.load();
      queuedSeparation = Number(value);
    }
  }

  video.addEventListener('loadedmetadata', () => {
    if (queuedSeparation !== null) seek(queuedSeparation);
  });
  video.addEventListener('loadeddata', () => stage.classList.add('has-frame'));
  video.addEventListener('seeked', () => stage.classList.add('has-frame'));
  video.addEventListener('timeupdate', () => {
    if (video.paused || drag) return;
    const t = video.currentTime;
    const open = t <= openingSeconds ? t : 2 * openingSeconds - t;
    slider.value = Math.round(100 * Math.max(0, open) / openingSeconds);
  });
  video.addEventListener('play', updateButton);
  video.addEventListener('pause', updateButton);
  function showStill() {
    wantsPlayback = false;
    video.pause();
    controls.hidden = true;
    stage.classList.remove('has-frame', 'is-interactive');
  }
  video.addEventListener('error', showStill);
  video.querySelector('source:last-of-type').addEventListener('error', showStill);

  toggle.addEventListener('click', () => {
    wantsPlayback = video.paused;
    updatePlayback();
  });
  slider.addEventListener('input', () => seek(slider.value));
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: Number(slider.value), moved: false };
  });
  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
      drag.moved = true;
      stage.setPointerCapture(event.pointerId);
    }
    const value = Math.round(drag.start + 160 * dx / stage.clientWidth);
    seek(Math.min(100, Math.max(0, value)));
  });
  function endDrag() { drag = null; }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);
  stage.addEventListener('pointerleave', () => { if (!drag?.moved) endDrag(); });
  stage.addEventListener('dragstart', event => event.preventDefault());

  reduced.addEventListener('change', event => {
    if (event.matches) {
      wantsPlayback = false;
      updatePlayback();
    }
  });
  document.addEventListener('visibilitychange', updatePlayback);
  controls.hidden = false;
  stage.classList.add('is-interactive');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updatePlayback();
    });
    observer.observe(stage);
  } else {
    inView = true;
    updatePlayback();
  }
}

function setupResearchPreview() {
  const figure = document.querySelector('.topic-preview');
  const preview = figure.querySelector('img');
  const caption = figure.querySelector('figcaption');
  let selected = null;
  function show(link) {
    if (link === selected || !figure.getClientRects().length) return;
    selected = link;
    const image = new Image();
    image.onload = () => {
      if (selected !== link) return;
      preview.src = image.src;
      preview.alt = link.dataset.alt;
      caption.textContent = link.dataset.caption;
    };
    image.src = link.dataset.preview;
  }
  for (const link of document.querySelectorAll('.research-index a')) {
    link.addEventListener('pointerenter', () => show(link));
    link.addEventListener('focus', () => show(link));
  }
}
setupDroplets();
setupResearchPreview();
