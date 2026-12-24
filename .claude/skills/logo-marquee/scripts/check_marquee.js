// Check a built marquee in a real browser and take screenshots.
// Usage: node check_marquee.js preview.html out-dir
// Prints a JSON report; exits 1 if a check fails.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const [file, outDir] = process.argv.slice(2);
  if (!file || !outDir) { console.error('usage: node check_marquee.js preview.html out-dir'); process.exit(2); }
  fs.mkdirSync(outDir, { recursive: true });
  const url = 'file://' + path.resolve(file);
  const b = await chromium.launch();
  const report = { checks: [], shots: [] };
  const check = (name, ok, detail) => report.checks.push({ name, ok: !!ok, detail });

  const open = async (vp, opts = {}) => {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('.mn-lm').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(500);
    return { ctx, p };
  };
  const tx = p => p.evaluate(() => getComputedStyle(document.querySelector('.mn-lm-track')).transform);

  // Desktop
  let { ctx, p } = await open({ width: 1440, height: 900 });
  const info = await p.evaluate(() => {
    const r = document.querySelector('.mn-lm');
    const imgs = [...r.querySelectorAll('.mn-lm-list:not([aria-hidden]) > .mn-lm-item:not(.mn-lm-fill) img')];
    return {
      ready: r.classList.contains('is-ready'),
      copies: r.querySelectorAll('.mn-lm-list[aria-hidden="true"]').length,
      visibleAltMissing: imgs.filter(i => !i.alt.trim()).length,
      broken: imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.src),
      hiddenFocusable: [...r.querySelectorAll('[aria-hidden="true"] a')].filter(a => a.tabIndex !== -1).length,
      pageOverflowX: document.documentElement.scrollWidth - innerWidth,
      dur: getComputedStyle(r).getPropertyValue('--lm-dur'),
      visiblePlates: [...r.querySelectorAll('.mn-lm-plate')].filter(x => { const b = x.getBoundingClientRect(); return b.right > 0 && b.left < innerWidth && b.width > 0; }).length,
      layout: [...r.classList].find(c => /--(flat|tilt|ring)$/.test(c)),
    };
  });
  check('script ran (is-ready)', info.ready);
  check('a hidden copy exists for the seamless loop', info.copies >= 1, info.copies);
  check('every visible logo has alt text', info.visibleAltMissing === 0, info.visibleAltMissing);
  check('no broken logo images', info.broken.length === 0, info.broken);
  check('links in the hidden copy are out of the tab order', info.hiddenFocusable === 0, info.hiddenFocusable);
  check('plates are on screen', info.visiblePlates >= 3, info.visiblePlates);
  check('page has no horizontal scroll (desktop)', info.pageOverflowX <= 1, info.pageOverflowX);
  const t1 = await tx(p); await p.waitForTimeout(1200); const t2 = await tx(p);
  check('strip is moving', t1 !== t2, [t1, t2]);
  const shot = async (pg, name) => { const el = await pg.$('.mn-lm'); const f = path.join(outDir, name); await el.screenshot({ path: f }); report.shots.push(f); };
  await shot(p, 'desktop.png');
  await p.hover('.mn-lm-stage'); await p.waitForTimeout(150); const h1 = await tx(p); await p.waitForTimeout(800); const h2 = await tx(p);
  check('hover pauses the strip', h1 === h2, [h1, h2]);
  await p.mouse.move(5, 5);
  await p.click('.mn-lm-toggle'); await p.waitForTimeout(150); const b1 = await tx(p); await p.waitForTimeout(800); const b2 = await tx(p);
  const pressed = await p.getAttribute('.mn-lm-toggle', 'aria-pressed');
  check('pause button stops the strip and sets aria-pressed', b1 === b2 && pressed === 'true', { pressed });
  await ctx.close();

  // Mobile
  ({ ctx, p } = await open({ width: 390, height: 844 }));
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check('page has no horizontal scroll (mobile)', ov <= 1, ov);
  const m1 = await tx(p); await p.waitForTimeout(1000); const m2 = await tx(p);
  check('strip moves on mobile', m1 !== m2);
  await shot(p, 'mobile.png');
  await ctx.close();

  // Reduced motion
  ({ ctx, p } = await open({ width: 1440, height: 900 }, { reduced: true }));
  const r1 = await tx(p); await p.waitForTimeout(800); const r2 = await tx(p);
  check('reduced motion: still wall, no movement', r1 === r2 && (r1 === 'none' || r1 === 'matrix(1, 0, 0, 1, 0, 0)'), r1);
  await shot(p, 'reduced-motion.png');
  await ctx.close();

  await b.close();
  report.info = info;
  console.log(JSON.stringify(report, null, 1));
  process.exit(report.checks.every(c => c.ok) ? 0 : 1);
})();
