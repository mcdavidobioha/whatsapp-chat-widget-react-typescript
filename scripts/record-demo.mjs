// Records the README demo: a scripted walkthrough of the widget on a mock pricing page, saved as assets/demo.gif and
// assets/demo.mp4. Playwright is not a dependency of this repo. Install it somewhere temporary and point at it:
//   npm i playwright --prefix /tmp/pw && PLAYWRIGHT_DIR=/tmp/pw node scripts/record-demo.mjs
// Requires ffmpeg on the PATH. Run `npx playwright install chromium` once if no browser is installed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const assets = join(root, 'assets');
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR ?? root] }));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTH = 1000;
const HEIGHT = 650;
const MESSAGE = 'hey my api key isnt working after upgrade pls help asap';

// A visible cursor with a click ripple, so viewers can follow every action.
const cursorScript = () => {
  const style = document.createElement('style');
  style.textContent = `
    #demo-cursor{position:fixed;z-index:2147483647;left:0;top:0;width:26px;height:26px;pointer-events:none;transform:translate(-100px,-100px);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
    #demo-ripple{position:fixed;z-index:2147483646;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #25d366;pointer-events:none;opacity:0}
    #demo-ripple.go{animation:ripple .45s ease-out}
    @keyframes ripple{from{opacity:.9;transform:scale(.3)}to{opacity:0;transform:scale(1.5)}}`;
  const cursor = document.createElement('div');
  cursor.id = 'demo-cursor';
  cursor.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 9-6.5 1.6L9 19z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const ripple = document.createElement('div');
  ripple.id = 'demo-ripple';
  const attach = () => document.body.append(cursor, ripple);
  document.head ? document.head.append(style) : document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  document.body ? attach() : document.addEventListener('DOMContentLoaded', attach);
  addEventListener('mousemove', (e) => { cursor.style.transform = `translate(${e.clientX - 5}px,${e.clientY - 3}px)`; }, true);
  addEventListener('mousedown', (e) => {
    ripple.style.left = e.clientX + 'px';
    ripple.style.top = e.clientY + 'px';
    ripple.classList.remove('go');
    void ripple.offsetWidth;
    ripple.classList.add('go');
  }, true);
};

const work = mkdtempSync(join(tmpdir(), 'wcr-demo-'));
execFileSync('node', ['scripts/inline-css.mjs'], { cwd: root, stdio: 'ignore' });
const server = await createServer({ configFile: join(root, 'scripts/demo-stage/vite.config.ts'), server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();

const browser = await chromium.launch({ channel: 'chromium' });
try {
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
    recordVideo: { dir: work, size: { width: WIDTH, height: HEIGHT } },
  });
  await context.addInitScript(cursorScript);
  // Serve the local stage under a realistic origin, so the page-context footer reads https://acme.cloud/pricing.
  await context.route('https://acme.cloud/**', async (route) => {
    const response = await route.fetch({ url: route.request().url().replace('https://acme.cloud', 'http://localhost:5199') });
    await route.fulfill({ response });
  });
  const startedAt = Date.now();
  const page = await context.newPage();
  await page.goto('https://acme.cloud/pricing?utm_source=github&utm_campaign=readme');
  const launcher = page.getByRole('button', { name: 'Chat on WhatsApp' });
  await launcher.waitFor();
  await page.mouse.move(760, 420);
  await sleep(300);
  const trimStart = (Date.now() - startedAt) / 1000; // everything before this is page load

  let at = { x: 760, y: 420 };
  const glide = async (target, ms = 650) => {
    const box = await target.boundingBox();
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const steps = Math.max(8, Math.round(ms / 16));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in-out
      await page.mouse.move(at.x + (to.x - at.x) * e, at.y + (to.y - at.y) * e);
      await sleep(16);
    }
    at = to;
  };
  const click = async (target, ms) => { await glide(target, ms); await page.mouse.down(); await sleep(70); await page.mouse.up(); };
  // The form is taller than a 650px window, so scroll the panel the way a visitor would.
  const scrollPanel = async (px) => {
    for (let done = 0; done < px; done += 12) { await page.mouse.wheel(0, 12); await sleep(16); }
  };
  const type = (text) => page.keyboard.type(text, { delay: 45 });

  await sleep(900);                                            // greeting bubble and notification dot
  await click(launcher, 650);                                  // open
  await sleep(350);
  await click(page.locator('label.wcr-agent', { hasText: 'Tunde' }), 600);
  await sleep(250);
  await click(page.getByLabel('Name'), 400);
  await type('David');
  await click(page.getByLabel('Subject'), 350);
  await type('Order #4821');
  await click(page.getByLabel('Message'), 350);
  await type(MESSAGE);
  await sleep(200);
  await scrollPanel(130);
  await sleep(150);
  await click(page.getByRole('button', { name: 'Polish with AI' }), 500);
  await page.getByRole('button', { name: 'Undo' }).waitFor();
  await sleep(1200);                                           // read the rewrite
  await click(page.getByRole('button', { name: 'Start WhatsApp Chat' }), 500);
  await page.getByLabel('WhatsApp handoff preview').waitFor();
  await sleep(2000);                                           // hold on the result

  const video = page.video();
  await context.close();
  let webm = await video.path();
  if (process.env.DEMO_KEEP_WEBM) { renameSync(webm, process.env.DEMO_KEEP_WEBM); webm = process.env.DEMO_KEEP_WEBM; } // for tuning the encoder
  const total = (Date.now() - startedAt) / 1000 - trimStart;
  console.log(`walkthrough: ${total.toFixed(1)}s`);

  mkdirSync(assets, { recursive: true });
  const input = ['-y', '-loglevel', 'error', '-ss', trimStart.toFixed(2), '-i', webm];
  execFileSync('ffmpeg', [...input, '-an', '-vf', 'scale=800:-2:flags=lanczos', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'slow', '-movflags', '+faststart', join(assets, 'demo.mp4')]);
  const palette = join(work, 'palette.png');
  const scale = 'fps=20,scale=800:-1:flags=lanczos';
  execFileSync('ffmpeg', [...input, '-vf', `${scale},palettegen=stats_mode=diff:max_colors=80`, palette]);
  execFileSync('ffmpeg', [...input, '-i', palette, '-lavfi', `${scale}[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', join(assets, 'demo.gif')]);
  for (const name of ['demo.gif', 'demo.mp4']) console.log(name, (statSync(join(assets, name)).size / 1024).toFixed(0) + ' kB');
} finally {
  await browser.close();
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
