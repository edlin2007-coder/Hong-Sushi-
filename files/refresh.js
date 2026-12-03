(() => {
  'use strict';
  const panel = document.getElementById('navMobile');
  const opener = document.querySelector('.birdseye-header .hs-menu-toggle');
  if (!panel || !opener) return;
  const toggles = [...document.querySelectorAll('.hs-menu-toggle')];

  function setOpen(open, restoreFocus = true) {
    document.body.classList.toggle('nav-open', open);
    panel.inert = !open;
    toggles.forEach(button => {
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    if (open) panel.querySelector('a.wsite-menu-item')?.focus();
    else if (restoreFocus) opener.focus();
  }

  // Own the new buttons even when a cached legacy theme has attached its handler.
  document.addEventListener('click', event => {
    if (event.target.closest('.hs-menu-toggle')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(!document.body.classList.contains('nav-open'));
    } else if (document.body.classList.contains('nav-open') && !panel.contains(event.target)) {
      setOpen(false, false);
    }
  }, true);

  document.addEventListener('keydown', event => {
    if (!document.body.classList.contains('nav-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab') {
      const controls = [...panel.querySelectorAll('button, a[href]')];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  });

  addEventListener('resize', () => {
    if (innerWidth > 992 && document.body.classList.contains('nav-open')) setOpen(false, false);
  });
  const updateHeader = () => document.body.classList.toggle('affix', scrollY > 50);
  addEventListener('scroll', updateHeader, {passive: true});
  updateHeader();
  setOpen(false, false);
})();
