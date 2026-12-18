import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'screenshots');

const PAGES = [
  { slug: 'home', path: '/' },
  { slug: 'prayer-times', path: '/prayer-times' },
  { slug: 'prayer-times-timetable', path: '/prayer-times', clickTab: 'Monthly Timetable' },
  { slug: 'ramadan', path: '/ramadan' },
  { slug: 'hijri-calendar', path: '/hijri-calendar' },
  { slug: 'qibla', path: '/qibla' },
  { slug: 'zakat', path: '/zakat' },
  { slug: 'announcements', path: '/announcements' },
  { slug: 'about', path: '/about' },
  { slug: 'contact', path: '/contact' },
];

const VIEWPORTS = [
  { label: '320', width: 320, height: 740 },
  { label: '375', width: 375, height: 812 },
  { label: '768', width: 768, height: 1024 },
  { label: '1024', width: 1024, height: 768 },
  { label: '1440', width: 1440, height: 900 },
  { label: 'landscape-844x390', width: 844, height: 390 },
];

const TV_VIEWPORTS = [
  { label: 'tv-720p', width: 1280, height: 720 },
  { label: 'tv-1080p', width: 1920, height: 1080 },
  { label: 'tv-4k', width: 3840, height: 2160 },
  { label: 'tv-portrait', width: 1080, height: 1920 },
];

const isExpectedGuestAuth401 = (msg) => {
  const text = msg.text() || '';
  const url = msg.location()?.url || '';
  return text.includes('401') && url.includes('/auth/me');
};

const run = async () => {
  await fs.mkdir(SCREENSHOTS_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  let failures = 0;

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      for (const route of PAGES) {
        const consoleErrors = [];
        const onConsole = (msg) => {
          if (msg.type() === 'error' && !isExpectedGuestAuth401(msg)) {
            consoleErrors.push(msg.text());
          }
        };
        const onPageError = (err) => {
          consoleErrors.push(err.message);
        };

        page.on('console', onConsole);
        page.on('pageerror', onPageError);

        try {
          await page.goto(`${BASE_URL}${route.path}`, {
            waitUntil: 'networkidle',
            timeout: 15000,
          });

          if (route.clickTab) {
            await page.click(`button[role="tab"]:has-text("${route.clickTab}")`);
            await page.waitForTimeout(450);
          }

          await page.evaluate(async () => {
            const step = Math.max(240, Math.floor(window.innerHeight * 0.75));
            for (let y = 0; y <= document.body.scrollHeight; y += step) {
              window.scrollTo(0, y);
              await new Promise((r) => setTimeout(r, 60));
            }
            window.scrollTo(0, 0);
          });
          await page.waitForTimeout(450);

          const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));

          const fileName = `${route.slug}-${vp.label}.png`;
          await page.screenshot({
            path: path.join(SCREENSHOTS_DIR, fileName),
            fullPage: true,
          });

          const hasOverflow = overflow.scrollWidth > overflow.innerWidth;
          if (hasOverflow || consoleErrors.length > 0) {
            failures += 1;
            console.error(
              `FAIL: ${route.path} (${route.slug}) @ ${vp.label} -> scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth}, errors=${consoleErrors.length}`
            );
            if (consoleErrors.length > 0) {
              console.error(`  Errors: ${consoleErrors.join(' | ')}`);
            }
          } else {
            console.log(`PASS: ${route.slug} @ ${vp.label} (${vp.width}x${vp.height})`);
          }
        } finally {
          page.off('console', onConsole);
          page.off('pageerror', onPageError);
        }
      }

      await context.close();
    }

    // Verify /tv zero-scroll fit across 720p, 1080p, 4K, and portrait kiosks
    for (const vp of TV_VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const consoleErrors = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !isExpectedGuestAuth401(msg)) {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => consoleErrors.push(err.message));

      await page.goto(`${BASE_URL}/tv`, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(400);

      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        hasRouteError: /Route Error/i.test(document.body.innerText || ''),
      }));

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, `${vp.label}.png`),
      });

      const hasAnyScroll =
        dims.scrollWidth > dims.innerWidth || dims.scrollHeight > dims.innerHeight;
      if (hasAnyScroll || consoleErrors.length > 0 || dims.hasRouteError) {
        failures += 1;
        console.error(
          `FAIL: /tv @ ${vp.label} -> scroll=${dims.scrollWidth}x${dims.scrollHeight}, viewport=${dims.innerWidth}x${dims.innerHeight}, errors=${consoleErrors.length}`
        );
      } else {
        console.log(`PASS: /tv @ ${vp.label} (${vp.width}x${vp.height})`);
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log(`\nScreenshots saved to ${SCREENSHOTS_DIR}`);
  if (failures > 0) {
    console.error(`Responsive check failed with ${failures} issue(s).`);
    process.exit(1);
  }
  console.log('Responsive check passed cleanly across all pages and TV viewports.');
};

run().catch((err) => {
  console.error('Responsive check crashed:', err);
  process.exit(1);
});
