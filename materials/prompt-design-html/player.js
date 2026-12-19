(() => {
  const root = document.documentElement;
  const slides = Array.from(document.querySelectorAll('.slide'));
  const picker = document.querySelector('#slide-picker');
  const context = document.querySelector('#slide-counter');
  const previous = document.querySelector('#previous');
  const next = document.querySelector('#next');
  const reading = document.querySelector('#reading');
  const audioLinks = Array.from(document.querySelectorAll('[data-audio]'));
  let current = 0;

  function indexFromLocation() {
    const id = location.hash.slice(1).replace(/^slide=(?:id\.)?/, '');
    return Math.max(0, slides.findIndex(slide => slide.id === id));
  }

  function show(index, writeHistory = true) {
    audioLinks.forEach(link => link.nextElementSibling.pause());
    current = Math.min(slides.length - 1, Math.max(0, index));
    slides.forEach((slide, position) => { slide.hidden = position !== current; });
    const slide = slides[current];
    picker.value = slide.id;
    previous.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    context.textContent = `${current + 1} / ${slides.length}`;
    context.setAttribute('aria-label', `Slide ${current + 1} of ${slides.length}: ${slide.dataset.label}`);
    if (writeHistory && location.hash !== `#${slide.id}`) {
      history.pushState(null, '', `#${slide.id}`);
    }
    window.scrollTo(0, 0);
  }

  root.classList.add('enhanced');
  document.querySelectorAll('[data-enhancement]').forEach(control => { control.hidden = false; });
  show(indexFromLocation(), false);

  picker.addEventListener('change', () => show(picker.selectedIndex));
  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  reading.addEventListener('click', () => {
    reading.setAttribute('aria-pressed', String(root.classList.toggle('reading')));
    window.scrollTo(0, 0);
  });
  window.addEventListener('hashchange', () => show(indexFromLocation(), false));

  for (const link of audioLinks) {
    const clip = link.nextElementSibling;
    const label = link.getAttribute('aria-label');
    link.setAttribute('role', 'button');
    link.setAttribute('aria-pressed', 'false');
    clip.addEventListener('play', () => {
      link.setAttribute('aria-pressed', 'true');
      link.setAttribute('aria-label', label.replace('Play', 'Pause'));
    });
    clip.addEventListener('pause', () => {
      link.setAttribute('aria-pressed', 'false');
      link.setAttribute('aria-label', label);
    });
    link.addEventListener('keydown', event => {
      if (event.key !== ' ') return;
      event.preventDefault();
      link.click();
    });
    link.addEventListener('click', async event => {
      event.preventDefault();
      if (!clip.paused) { clip.pause(); return; }
      audioLinks.filter(other => other !== link).forEach(other => other.nextElementSibling.pause());
      try { await clip.play(); }
      catch { location.assign(link.href); }
    });
  }

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest('select, input, textarea, video, audio, [contenteditable]')) return;
    const keys = { ArrowLeft: current - 1, PageUp: current - 1, ArrowRight: current + 1,
      PageDown: current + 1, Home: 0, End: slides.length - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    show(keys[event.key]);
  });
})();
