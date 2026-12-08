// Take the entry's screenshots: serve the staged scenes to headless Chrome and save
// each frame named in shots.json into screenshots/. Also reports any console error.
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = '/home/hatch/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.91/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.env.SHOT_BASE ?? 'http://localhost:8123';
const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('console', (msg) => { if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text()); });
page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));

for (const shot of shots) {
  await page.goto(`${BASE}/index.html${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 120));
  await page.screenshot({ path: new URL(`./screenshots/${shot.name}`, import.meta.url).pathname, type: 'jpeg', quality: 84 });
  console.log('shot', shot.name);
}
await browser.close();
