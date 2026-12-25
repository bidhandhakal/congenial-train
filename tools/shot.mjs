// Headless playtest + screenshot. Own browser process + temp profile per call, so agents never collide.
// node tools/shot.mjs dist/x.html shots/a.png [--query="autostart=grubb&god"] [--wait=2500] [--eval="js expr, may be async; result printed"] [--size=1280x720] [--then="js after eval" --wait2=1000]
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const a = process.argv.slice(2), arg = (k, d) => { const x = a.find(x => x.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : d; }, sleep = (ms) => new Promise(r => setTimeout(r, ms));
const [W, H] = arg('size', '1280x720').split('x'); const url = pathToFileURL(path.resolve(a[0])).href + '?' + arg('query', '');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clonk-'));
const p = spawn('/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, `--window-size=${W},${H}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const kill = () => { try { p.kill('SIGKILL'); } catch {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }, 200); };
const guard = setTimeout(() => { console.error('TIMEOUT'); kill(); setTimeout(() => process.exit(2), 400); }, +arg('timeout', 90000));
try {
  const f = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 150 && !fs.existsSync(f); i++) await sleep(100); await sleep(150);
  const port = fs.readFileSync(f, 'utf8').split('\n')[0]; const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map(); let errs = 0;
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') { if (errs++ < 12) console.log('EXCEPTION', (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 700)); } else if (d.method === 'Runtime.consoleAPICalled' && (['error', 'warning'].includes(d.params.type) || a.includes('--log'))) { if (errs++ < 25) console.log('console.' + d.params.type, d.params.args.map(x => x.value ?? x.description ?? '').join(' ').slice(0, 700)); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, replMode: true }); const e = r.result?.exceptionDetails; console.log('=>', e ? 'EVAL ERROR ' + (e.exception?.description || e.text) : JSON.stringify(r.result?.result?.value)); };
  const shot = async (o) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(path.resolve(o)), { recursive: true }); fs.writeFileSync(o, Buffer.from(r.result.data, 'base64')); console.log('shot', o); };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +arg('dsf', 1), mobile: false }); await send('Page.navigate', { url });
  await sleep(+arg('wait', 2500)); if (arg('eval')) await ev(arg('eval')); await sleep(+arg('wait1', 200)); await shot(a[1]);
  if (arg('then')) { await ev(arg('then')); await sleep(+arg('wait2', 800)); await shot(a[1].replace(/\.png$/, '-2.png')); }
} catch (e) { console.error('shot failed', e); process.exitCode = 1; } clearTimeout(guard); kill(); setTimeout(() => process.exit(), 500);
