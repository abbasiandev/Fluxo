// Run with Playwright installed. No external traffic or writes to application APIs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = path.resolve(process.argv[2] || 'out');
const files = fs.readdirSync(root, { recursive: true });
const urls = files.filter((f) => f.endsWith('.html')).map((f) => '/' + f.replace(/index\.html$/, ''));
const prices = Object.fromEntries(urls.filter((u) => u.startsWith('/products/')).map((u) => [u.split('/')[2], 1234567]));
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0].replace(/\/$/, '/index.html')));
  if (!file.startsWith(root + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader(
    'Content-Type',
    ({
      html: 'text/html; charset=utf-8',
      js: 'application/javascript',
      css: 'text/css',
      svg: 'image/svg+xml',
      json: 'application/json',
      woff2: 'font/woff2',
      webp: 'image/webp',
    })[file.split('.').pop()] || 'application/octet-stream',
  );
  res.end(fs.readFileSync(file));
});

async function run() {
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--disable-background-networking'],
  });
  try {
    for (const mobile of [true, false]) {
      const ctx = await browser.newContext({
        serviceWorkers: 'block',
        isMobile: mobile,
        hasTouch: mobile,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      });
      const counts = new Map();
      await ctx.route('**/*', async (route) => {
        const req = route.request();
        const u = new URL(req.url());
        if (u.pathname.endsWith('/catalog-prices')) {
          const page = req.frame().page();
          counts.set(page, (counts.get(page) || 0) + 1);
          await new Promise((r) => setTimeout(r, Number(process.env.DELAY || 80)));
          return route
            .fulfill({
              status: Number(process.env.STATUS || 200),
              json: { prices },
              headers: {
                'Access-Control-Allow-Origin': base,
                'Access-Control-Allow-Credentials': 'true',
              },
            })
            .catch(() => {});
        }
        if (req.method() !== 'GET' || u.origin !== base || u.pathname.startsWith('/api/')) {
          return route.fulfill({ status: 204 });
        }
        return route.continue();
      });

      if (process.env.BOOT) {
        const page = await ctx.newPage();
        let documents = 0;
        const errors = [];
        page.on('pageerror', err => errors.push(err.message));
        page.on('request', req => { if (req.isNavigationRequest()) documents++; });
        await page.route('**/_next/static/**/*.js', route => route.abort());
        await page.addInitScript(() => sessionStorage.setItem('fluxo_live_prices_v2',
          JSON.stringify({ ts: Date.now(), prices: { 'chatgpt-plus': 99000 } })));
        for (const url of ['/', '/products/', '/products/chatgpt-plus/', '/blog/']) {
          documents = 0;
          counts.set(page, 0);
          await page.goto(base + url, {timeout: 5000});
          await page.waitForFunction(() => window.__FLUXO_HYDRATED__, null, {timeout: 2500});
          await page.waitForTimeout(300);
          assert.equal(documents, 1);
          assert.equal(await page.evaluate(() => document.readyState), 'complete');
          assert.equal(counts.get(page), url === '/blog/' ? 0 : 1);
          if (url !== '/blog/') {
            assert.equal(await page.locator('.live-amount').first().innerText(), (1234567).toLocaleString('fa-IR'));
          }
          assert.deepEqual(errors, []);
        }
        console.log({mobile, startup: 'passed'});
        await ctx.close();
        continue;
      }
      if (process.env.SEAL) {
        const page = await ctx.newPage();
        let requests = 0;
        let release;
        const held = new Promise((resolve) => {
          release = resolve;
        });
        await page.route('https://trustseal.enamad.ir/logo.aspx**', async (r) => {
          requests++;
          await held;
          await r.abort().catch(() => {});
        });
        try {
          await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('#fluxo-live-price-gate', { state: 'detached' });
          await page.waitForTimeout(600);
          assert.equal(await page.evaluate(() => document.readyState), 'complete');
          assert.equal(requests, 0);
          await page.locator('.footer-enamad').scrollIntoViewIfNeeded();
          await page.locator('.footer-enamad img').waitFor({ state: 'attached', timeout: 2500 });
          await page.waitForTimeout(150);
          assert.equal(requests, 1);
          assert.match(await page.locator('.footer-enamad a').getAttribute('href'), /^https:\/\/trustseal\.enamad\.ir\//);
        } finally {
          release();
          await ctx.close();
        }
        continue;
      }

      if (process.env.FLOWS) {
        await flows(ctx, base, mobile);
        await ctx.close();
        continue;
      }

      const queue = process.env.SAMPLE
        ? Array.from({ length: 5 }, () => [
            '/',
            '/products/',
            '/products/leonardo-ai-pro/',
            '/blog/',
            '/account/',
            '/contact/',
          ]).flat()
        : [...urls];
      let failures = 0;
      await Promise.all(
        Array.from({ length: process.env.SAMPLE ? 1 : 4 }, async () => {
          const page = await ctx.newPage();
          let errors = [];
          page.on('pageerror', (e) => errors.push(e.message.slice(0, 130)));
          page.on('response', (r) => {
            if (r.status() >= 400 && !r.url().includes('/api/')) errors.push(r.url().slice(-90));
          });
          await page.addInitScript(() => {
            sessionStorage.clear();
            new PerformanceObserver((l) => {
              window.lcp = l.getEntries().at(-1).startTime;
            }).observe({ type: 'largest-contentful-paint', buffered: true });
          });
          while (queue.length) {
            const url = queue.shift();
            errors = [];
            counts.set(page, 0);
            try {
              const r = await page.goto(base + url, { timeout: 15000 });
              if (!r.ok()) errors.push(r.status());
              const target = {
                '/login/': '/login-phone/',
                '/profile/': '/account/',
                '/dashboard/': '/account/',
                '/tickets/': '/account/#tickets',
              }[url];
              if (target) await page.waitForURL(base + target, { timeout: 3000 });
              await page.waitForFunction(() => window.__FLUXO_HYDRATED__, null, { timeout: 5000 });
              await page.waitForTimeout(process.env.SAMPLE ? 310 : 160);
              await page.waitForSelector('#fluxo-live-price-gate', { state: 'detached', timeout: 5000 });
              const stats = await page.evaluate(() => ({
                text: document.body.innerText.trim().length,
                gate: !!document.querySelector('#fluxo-live-price-gate'),
                width: document.documentElement.scrollWidth - innerWidth,
                lcp: window.lcp,
                dom: document.getElementsByTagName('*').length,
                ready: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
              }));
              if (!stats.text || stats.width > 2 || stats.gate) errors.push('layout');
              if (counts.get(page) !== Number(url === '/' || url.startsWith('/products/'))) {
                errors.push('prices ' + counts.get(page));
              }
              if (errors.length) failures++;
              console.log(JSON.stringify({ mobile, url, ...stats, errors }));
            } catch (e) {
              failures++;
              console.log(JSON.stringify({ mobile, url, errors: [e.message.slice(0, 150)] }));
            }
          }
        }),
      );
      console.error({ mobile, files: urls.length, failures });
      if (failures) process.exitCode = 1;
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

server.listen(0, '127.0.0.1', () =>
  run()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => server.close()),
);

async function flows(ctx, base, mobile) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let mode = 'slow';
  let requests = 0;

  await page.route('**/catalog-prices', async (route) => {
    requests++;
    if (mode === 'offline') return route.abort();
    if (mode === 'slow') await new Promise((r) => setTimeout(r, 5000));
    return route.fulfill({
      status: mode === 'fail' ? 500 : 200,
      json: { prices },
      headers: {
        'Access-Control-Allow-Origin': base,
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  });

  // 1) Slow pricing must NOT block scrolling, searching, comparing, or navigation.
  await page.goto(base + '/products/');
  await page.waitForFunction(() => window.__FLUXO_HYDRATED__);
  const pill = page.locator('#fluxo-live-price-gate');
  const cards = page.locator('.catalog-card');
  await pill.waitFor({ state: 'visible' });
  assert.match(await cards.first().locator('.live-amount').innerText(), /[۰-۹]/);
  // Interact while prices are still slow/in-flight.
  assert.equal(await cards.count(), 12);
  await page.locator('.catalog-section .guides-more-link button').click();
  assert.ok((await cards.count()) > 12);
  await page.locator('#catalog-search').fill('cursor');
  await page.waitForFunction(() => document.querySelectorAll('.catalog-card').length < 12);
  await page.locator('.compare-toggle-btn').first().click();

  // After 4s failsafe, pill switches to fallback while still non-blocking; then live response clears it.
  await pill.waitFor({ state: 'detached', timeout: 7000 });
  assert.equal(await cards.first().locator('.live-amount').innerText(), (1234567).toLocaleString('fa-IR'));
  assert.equal(requests, 1);

  // Each new pricing route revalidates, even if sessionStorage is warm.
  mode = 'ok';
  await page.locator('.catalog-card-link').first().click();
  await page.waitForSelector('.purchase-button:enabled');
  await page.waitForTimeout(450);
  assert.equal(await page.locator('.route-progress-bar.is-active').count(), 0, 'route bar stuck');
  assert.equal(requests, 2);
  await page.reload();
  await page.waitForFunction(() => window.__FLUXO_HYDRATED__);
  await page.waitForTimeout(300);
  assert.equal(requests, 3, 'reload must revalidate once');
  assert.equal(await pill.count(), 0);

  // 3) Graceful fallback + manual retry on 500 and offline (CTA remains enabled).
  for (const failMode of ['fail', 'offline']) {
    mode = failMode;
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(base + '/products/chatgpt-plus/');
    await page.getByText('قیمت‌های پایه نمایش داده شد', { exact: false }).waitFor({ state: 'visible' });
    assert.ok(await page.locator('.purchase-button').isEnabled(), 'purchase button must stay enabled');
    mode = 'ok';
    await pill.locator('.live-price-action').click();
    await pill.waitFor({ state: 'detached' });
    console.log({ mobile, recovered: failMode });
  }

  // 4) Non-price page triggers zero fetches on load, then fetches when entering product.
  const n = requests;
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(base + '/blog/chatgpt-vs-claude-comparison/');
  await page.waitForFunction(() => window.__FLUXO_HYDRATED__);
  assert.equal(requests, n);
  await page.locator('.blog-product-card').first().click();
  await page.waitForSelector('.purchase-button:enabled');
  await page.waitForTimeout(400);
  assert.ok(requests > n);

  // 5) Account dashboard retry + logout flow.
  await page.route('**/api/v1/users/me', (r) =>
    r.fulfill({
      json: { id: 1, first_name: 'Demo' },
      headers: {
        'Access-Control-Allow-Origin': base,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': '*',
      },
    }),
  );
  let dashboard = 0;
  await page.route('**/api/v1/users/me/dashboard', (r) =>
    r.fulfill({
      status: ++dashboard === 1 ? 500 : 200,
      json: { orders: [], tickets: [], inquiries: [] },
      headers: {
        'Access-Control-Allow-Origin': base,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': '*',
      },
    }),
  );
  await page.evaluate(() => localStorage.setItem('fluxo_token', 'mock'));
  await page.goto(base + '/account/');
  await page.locator('[role=alert] button').click();
  await page.waitForFunction(() => !document.querySelector('[role=alert] button'));
  await page.getByText('خروج', { exact: true }).first().click();
  await page.waitForSelector('.account-guest-grid');
  assert.equal(await page.locator('.account-user-bar').count(), 0);
  assert.equal(dashboard, 2);
  assert.deepEqual(errors, []);
  console.log({ mobile, flows: 'passed' });
}
