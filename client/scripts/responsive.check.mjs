import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'screenshots');

const PAGES = [
  { slug: 'home', path: '/' },
  { slug: 'prayer-times', path: '/prayer-times' },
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

          // Trigger scroll-reveal sections down the page, then return to top for full-page screenshot
          await page.evaluate(async () => {
            const step = Math.max(240, Math.floor(window.innerHeight * 0.75));
            for (let y = 0; y <= document.body.scrollHeight; y += step) {
              window.scrollTo(0, y);
              await new Promise((r) => setTimeout(r, 80));
            }
            window.scrollTo(0, 0);
          });
          await page.waitForTimeout(550);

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
              `FAIL: ${route.path} @ ${vp.label} (${vp.width}x${vp.height}) -> scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth}, errors=${consoleErrors.length}`
            );
            if (consoleErrors.length > 0) {
              console.error(`  Errors: ${consoleErrors.join(' | ')}`);
            }
          } else {
            console.log(
              `PASS: ${route.path} @ ${vp.label} (${vp.width}x${vp.height})`
            );
          }
        } catch (err) {
          failures += 1;
          console.error(`FAIL: ${route.path} @ ${vp.label} -> ${err.message}`);
        } finally {
          page.off('console', onConsole);
          page.off('pageerror', onPageError);
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log(`\nScreenshots saved to ${SCREENSHOTS_DIR}`);
  if (failures > 0) {
    console.error(`Responsive check finished with ${failures} failure(s).`);
    process.exit(1);
  }
  console.log('Responsive check passed cleanly across all pages and viewports.');
  process.exit(0);
};

run().catch((err) => {
  console.error('Responsive runner crashed:', err.message);
  process.exit(1);
});
