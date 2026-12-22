// Headless Chrome screenshots over CDP (needs the dev server on :5174).
// node tools/shot.mjs <url-path> <out.jpg> [--size 1600x900] [--js "expr"] [--wait ms] [--multi file.json]
// --multi: [{ "js": "...", "wait": 300, "out": "a.jpg" }, ...] runs several shots in one page.
import { spawn } from 'node:child_process'; import { writeFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [path, out, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
const [w, h] = (opt.size || '1600x900').split('x').map(Number), dir = mkdtempSync(join(tmpdir(), 'shot-'));
const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${w},${h}`, '--hide-scrollbars', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank']);
const port = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); setTimeout(() => no(new Error('chrome start timeout')), 20000); });
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
let id = 0; const wait = new Map(), logs = []; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 3000)); };
const send = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); }), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) logs.push('EVAL ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text)); return r.result?.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: path.startsWith('http') ? path : `http://localhost:${process.env.PORT || 5174}/${path.replace(/^\//, '')}` });
for (let i = 0; i < 240 && !(await ev('!!window.__ready')); i++) { await sleep(250); if (logs.some((l) => l.startsWith('EXC'))) break; }
const snap = async (file) => { const r = await send('Page.captureScreenshot', { format: file.endsWith('.png') ? 'png' : 'jpeg', quality: 88 }); if (r.result) writeFileSync(file, Buffer.from(r.result.data, 'base64')); else logs.push('no screenshot'); };
const jobs = opt.multi ? JSON.parse(readFileSync(opt.multi, 'utf8')) : [{ js: opt.js, wait: Number(opt.wait || 200), out }];
for (const j of jobs) { if (j.js) { const v = await ev(j.js); if (v !== undefined) console.log(JSON.stringify(v)); } await sleep(j.wait ?? 300); if (j.out) await snap(j.out); }
if (logs.length) console.log([...new Set(logs)].filter((l) => !l.includes('missing model') && !l.includes('X3595')).slice(0, 12).join('\n'));
await Promise.race([send('Browser.close'), sleep(1500)]); try { chrome.kill(); } catch { /* gone */ } await sleep(200); try { rmSync(dir, { recursive: true, force: true }); } catch { /* busy */ } process.exit(0);
