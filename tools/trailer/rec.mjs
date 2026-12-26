// Deterministic trailer recorder. node tools/trailer/rec.mjs shotA,shotB [--every=1] [--size=1920x1080]
// Writes shots/tr/<shot>/00001.jpg ... plus sfx.json (every sound the game asked for, with its time in the shot).
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const arg = (k, d) => { const x = process.argv.find(x => x.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : d; }, sleep = (ms) => new Promise(r => setTimeout(r, ms));
const names = process.argv[2].split(','), every = +arg('every', 1), probe = +arg('probe', 0), at = arg('at', '') && arg('at', '').split(',').map(Number), [W, H] = arg('size', '1920x1080').split('x').map(Number), here = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), root = path.resolve(here, '../..'), film = process.env.FILM, out = path.join(root, film ? 'shots/tr-' + film : 'shots/tr');
const page = pathToFileURL(path.join(root, 'dist/index.html')).href, inject = fs.readFileSync(path.join(here, 'inject.js'), 'utf8'), shots = fs.readFileSync(path.join(here, 'shots.js'), 'utf8') + (film ? (film === 'tale' ? ['attempts', 'cast', film] : [film]).map(f => '\n' + fs.readFileSync(path.join(here, f, 'shots.js'), 'utf8')).join('') : '');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clonkrec-'));
const p = spawn('/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
const end = (c) => { p.kill('SIGKILL'); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(c); }, 300); };
const guard = setTimeout(() => { console.log('TIMEOUT', names.join()); end(2); }, +arg('timeout', 560) * 1000);
try {
  const f = path.join(dir, 'DevToolsActivePort'); while (!fs.existsSync(f)) await sleep(100); await sleep(200);
  const t = (await (await fetch(`http://127.0.0.1:${fs.readFileSync(f, 'utf8').split('\n')[0]}/json`)).json()).find(x => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0, errs = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown' && errs++ < 8) console.log('EXC', d.params.exceptionDetails.exception?.description?.slice(0, 300)); };
  const send = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, replMode: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval'); return r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  for (const n of names) {
    const t0 = Date.now(), q = await (async () => { await send('Page.navigate', { url: 'about:blank' }); return ev(`${shots};SHOTS['${n}']?.q ?? null`); })(); if (q === null) { console.log('no shot', n); continue; }
    await send('Page.navigate', { url: page + '?' + q }); for (let i = 0; i < 100; i++) { await sleep(100); if (await ev('!!(window.__game&&__game.ui&&__game.ui._.U.fontOk!==undefined||window.__game?.run)').catch(() => 0)) break; } await sleep(700);
    await ev(shots); const dur = await ev(`__begin('${n}')`), N = Math.round(dur * 60); if (probe) { console.log(n, await ev(`__probe(${probe})`)); continue; } const skip = await ev('__skip()'), d = path.join(out, n); fs.rmSync(d, { recursive: true, force: true }); fs.rmSync(d + '-m', { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    for (let i = 0; i < N; i++) { await ev(`__cap_frame(${skip + i})`); if (at ? !at.some(q => Math.round(q * 60) === i) : i % every) continue; const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true }); fs.writeFileSync(path.join(d, String(i / every + 1 | 0).padStart(5, '0') + '.jpg'), Buffer.from(s.result.data, 'base64'));
      // a shot may ask for a white-on-black cut-out of its subject to go with a frame
      if (await ev(`!!window.__matte?.(${i / 60})`)) { const m = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }); fs.mkdirSync(d + '-m', { recursive: true }); fs.writeFileSync(path.join(d + '-m', String(i / every + 1 | 0).padStart(5, '0') + '.jpg'), Buffer.from(m.result.data, 'base64')); await ev('__unmatte()'); } }
    fs.writeFileSync(path.join(d, 'sfx.json'), await ev('JSON.stringify(__sfx)')); console.log(n, N + 'f', ((Date.now() - t0) / 1000).toFixed(1) + 's', await ev('__note()'));
  }
} catch (e) { console.log('FAILED', e.message.slice(0, 500)); clearTimeout(guard); end(1); } clearTimeout(guard); end(0);
