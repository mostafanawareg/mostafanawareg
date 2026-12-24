/* Logo marquee: one small script for every .mn-lm on the page.
   - repeats the logos until one set is wider than the screen, then adds a hidden copy for a seamless loop
   - sets the speed from data-speed (pixels per second), the ring radius, and the item index
   - pause button, and pauses itself when the strip is off screen */
(function () {
  function init(root) {
    if (root.dataset.lmInit) return;
    root.dataset.lmInit = '1';
    var stage = root.querySelector('.mn-lm-stage');
    var track = root.querySelector('.mn-lm-track');
    var list = track && track.querySelector('.mn-lm-list');
    if (!stage || !list) return;

    var items = Array.prototype.slice.call(list.children);
    var n = items.length;
    if (!n) return;
    items.forEach(function (li, i) { li.style.setProperty('--i', i); });
    root.style.setProperty('--n', n);

    var cs = getComputedStyle(root);
    var w = parseFloat(cs.getPropertyValue('--lm-w')) || 188;
    var gap = parseFloat(cs.getPropertyValue('--lm-gap')) || 22;
    var isRing = root.classList.contains('mn-lm--ring');

    // Ring radius so the plates just touch around the cylinder
    if (isRing) root.style.setProperty('--lm-r', ((w + gap) / (2 * Math.tan(Math.PI / Math.max(n, 3)))).toFixed(1) + 'px');

    // Fill: one set must be wider than the widest screen this page will meet, or the loop shows a gap
    var target = Math.max(stage.clientWidth, window.screen ? window.screen.width : 0, 1280) + w;
    var guard = 0;
    while (n * (w + gap) * (list.children.length / n) < target && guard++ < 12) {
      items.forEach(function (li) {
        var c = li.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        c.classList.add('mn-lm-fill');
        c.querySelectorAll('img').forEach(function (img) { img.alt = ''; });
        c.querySelectorAll('a').forEach(function (a) { a.tabIndex = -1; });
        list.appendChild(c);
      });
    }

    // The second copy that makes the loop seamless; hidden from screen readers and keyboard
    var copy = list.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('img').forEach(function (img) { img.alt = ''; img.loading = 'lazy'; });
    copy.querySelectorAll('a').forEach(function (a) { a.tabIndex = -1; });
    track.appendChild(copy);

    // Speed in px/s; a loop moves one set's width (flat, tilt) or one full turn (ring)
    var speed = parseFloat(root.dataset.speed) || 32;
    var setWidth = list.children.length * (w + gap);
    var dur = isRing ? Math.max(30, (2 * Math.PI * parseFloat(getComputedStyle(root).getPropertyValue('--lm-r'))) / speed) : setWidth / speed;
    root.style.setProperty('--lm-dur', dur.toFixed(1) + 's');

    // Pause button
    var btn = root.querySelector('.mn-lm-toggle');
    if (btn) {
      var label = btn.querySelector('.mn-lm-toggle-tx') || btn;
      var tPause = btn.dataset.pause || 'إيقاف الحركة', tPlay = btn.dataset.play || 'تشغيل الحركة';
      btn.addEventListener('click', function () {
        var paused = root.classList.toggle('is-paused');
        btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        label.textContent = paused ? tPlay : tPause;
      });
    }

    // Do not animate while nobody can see it
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { root.classList.toggle('is-offscreen', !e.isIntersecting); });
      }, { rootMargin: '100px' }).observe(root);
    }

    root.classList.add('is-ready');
  }
  function run() { document.querySelectorAll('.mn-lm').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  // Elementor editor preview re-renders widgets
  window.addEventListener('elementor/frontend/init', function () { setTimeout(run, 300); });
})();
