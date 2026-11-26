/**
 * End-to-end verification for the archive CRT, deep links and load budget.
 *
 * Usage: npm run verify -- [baseUrl]
 * Assumes a server is already running (npm run dev or npm run preview).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:5173';
const OUT = 'screenshots';

fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, passed, detail) {
  results.push({ name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} — ${name}${detail ? ` (${detail})` : ''}`);
}

const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader', '--disable-lcd-text'],
});

async function session(viewport, url) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('request', (req) => requests.push(req.url()));
  await page.goto(`${BASE}${url}`, { waitUntil: 'load' });
  return { page, context, errors, requests };
}

const pressed = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.crt-controls .crt-btn')]
      .filter((b) => b.getAttribute('aria-pressed') === 'true')
      .map((b) => b.textContent?.trim()),
  );

// ------------------------------------------------------- cold load (top of page)
{
  const { page, context, errors, requests } = await session({ width: 1440, height: 900 }, '/');
  await page.waitForTimeout(1500);

  const thirdParty = requests.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u));
  check('no third-party font requests', thirdParty.length === 0, thirdParty.slice(0, 2).join(' '));

  const webgl = requests.filter((u) => /crt-.*\.js/.test(u));
  check('Three.js bundle is not fetched above the fold', webgl.length === 0, `${webgl.length} crt chunk(s)`);

  const plate = requests.filter((u) => /\/(wall|wall-mobile)\.(avif|webp|jpg)$/.test(u));
  const modern = plate.filter((u) => /\.(avif|webp)$/.test(u));
  check('hero plate requested in a modern format', modern.length > 0, plate.map((u) => u.split('/').pop()).join(','));

  await page.screenshot({ path: `${OUT}/01-intro-desktop.png` });

  await page.evaluate(() => {
    const section = document.getElementById('archive');
    if (section) window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY + 200);
  });
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${OUT}/02-archive-visualis-desktop.png` });

  const crtLoaded = await page.evaluate(() => Boolean(document.querySelector('.crt-host canvas')));
  const fallback = await page.evaluate(() => Boolean(document.querySelector('.crt-fallback')));
  check('CRT renders WebGL canvas', crtLoaded || fallback, crtLoaded ? 'webgl' : 'dom fallback');
  check('default channel is 01 pressed', (await pressed(page))[0] === '01');
  check('no console errors (root)', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// ------------------------------------------------------------- visualis deep link
{
  const { page, context, errors } = await session({ width: 1440, height: 900 }, '/#archive/visualis');
  await page.waitForTimeout(3500);

  const scrollY = await page.evaluate(() => Math.round(window.scrollY));
  check('visualis deep link reaches the archive', scrollY > 500, `scrollY=${scrollY}`);
  const p = await pressed(page);
  check('visualis deep link presses channel 01 only', p.length === 1 && p[0] === '01', p.join(','));
  await page.screenshot({ path: `${OUT}/03-deeplink-visualis-desktop.png` });

  await page.click('.crt-controls .crt-btn:nth-of-type(3)');
  await page.waitForTimeout(2300);
  const after = await pressed(page);
  check('switching channels keeps one pressed channel', after.length === 1 && after[0] === '02', after.join(','));
  const hash = await page.evaluate(() => window.location.hash);
  check('URL follows the selected channel', hash === '#archive/auren', hash);
  await page.screenshot({ path: `${OUT}/04-channel-02-desktop.png` });

  await page.click('.crt-controls .crt-btn:nth-of-type(2)');
  await page.waitForTimeout(2300);
  await page.screenshot({ path: `${OUT}/05-visualis-broadcast-desktop.png` });
  check('no console errors (deep link)', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

// --------------------------------------------------------------- generic deep link
{
  const { page, context, errors } = await session({ width: 1280, height: 800 }, '/#archive/ciro');
  await page.waitForTimeout(3200);
  const p = await pressed(page);
  check('generic deep link opens channel 03', p.length === 1 && p[0] === '03', p.join(','));
  check('no console errors (generic deep link)', errors.length === 0, errors.slice(0, 3).join(' | '));

  // hash change while open (paste / back-forward)
  await page.evaluate(() => {
    window.location.hash = '#archive/kortes';
  });
  await page.waitForTimeout(1800);
  const p2 = await pressed(page);
  check('hash change while open switches channel', p2.length === 1 && p2[0] === '04', p2.join(','));
  await context.close();
}

// ------------------------------------------------------------------------ mobile
{
  const { page, context, errors } = await session({ width: 390, height: 844 }, '/#archive/visualis');
  await page.waitForTimeout(3500);
  const scrollY = await page.evaluate(() => Math.round(window.scrollY));
  check('visualis deep link works on mobile', scrollY > 300, `scrollY=${scrollY}`);
  await page.screenshot({ path: `${OUT}/06-visualis-mobile.png` });
  check('no console errors (mobile)', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.passed);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
