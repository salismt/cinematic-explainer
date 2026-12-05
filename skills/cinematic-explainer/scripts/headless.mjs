// Open a built film in headless Chromium (Playwright) with the GPU on, ready for __film.renderAt().
import {resolve} from 'node:path';
import {existsSync, statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export async function openFilm(target, {w = 1920, h = 1080, quiet = false} = {}) {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch { console.error('Playwright is not installed. Run once:\n  cd "' + resolve(import.meta.dirname) + '" && npm install && npx playwright install chromium'); process.exit(2); }
  let page_ = resolve(target);
  if (existsSync(page_) && statSync(page_).isDirectory()) page_ = resolve(page_, 'index.html');
  if (!existsSync(page_)) { console.error(`no built film at ${page_} (run build.mjs first)`); process.exit(2); }
  // Metal-backed ANGLE keeps WebGL2 on the GPU on macOS; elsewhere Chromium picks its own backend.
  const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  let browser;
  try { browser = await chromium.launch({channel: 'chromium', headless: true, args}); }   // new headless: real GPU path
  catch { browser = await chromium.launch({headless: true, args}); }
  const page = await browser.newPage({viewport: {width: Math.min(w, 1920), height: Math.min(h, 1080)}, deviceScaleFactor: 1});
  const log = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => log.push(`pageerror: ${e.message}`));
  await page.addInitScript(([W, H]) => { window.__FILM_HEADLESS = true; window.__FILM_W = W; window.__FILM_H = H; }, [w, h]);
  await page.goto(pathToFileURL(page_).href);
  await page.waitForFunction(() => window.__film && (window.__film.ready || window.__film.error), null, {timeout: 180000});
  const info = await page.evaluate(() => ({ready: __film.ready, error: __film.error, duration: __film.duration, title: __film.title, beats: __film.beats, scenes: __film.scenes, errors: __film.errors,
    gpu: (() => { const g = document.createElement('canvas').getContext('webgl2'); const d = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? (d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'webgl2') : 'none'; })()}));
  if (!quiet) console.log(`${info.title}: ${info.beats.length} beats, ${info.duration.toFixed(1)} s, renderer ${info.gpu}`);
  return {browser, page, info, log, file: page_};
}

// Pull a data: URL out of the page as a Buffer.
export const dataUrlBuffer = url => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
