// Takes the game's screenshots in headless Chrome (Node 22+, standard library only): serves game/
// with serve.ts, opens each scene listed in shots.json (?shot=...), waits for the game to say the
// frame is ready, and saves a 1280 x 800 JPEG under the gate's 256 KiB cap. Page errors are printed.
//
//   node tools/capture-shots.ts                 every scene into screenshots/
//   node tools/capture-shots.ts --out preview   into another folder
//   node tools/capture-shots.ts --only map      one scene (name or query fragment)
//   node tools/capture-shots.ts --query "?shot=play&seed=9" --out preview   any URL query
//   node tools/capture-shots.ts --query "?seed=7" --keys "Enter,Space,ArrowRight*5,KeyM" --out preview
//       play-test: load the game, press real keys (Name*count, 160 ms apart), then capture

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
};
const outDir = join(root, flag('--out') ?? 'screenshots');
const only = flag('--only');
const query = flag('--query');
const keys = flag('--keys');
const SERVE_PORT = 8123;
const DEBUG_PORT = 9333;
const MAX_BYTES = 256 * 1024;

type Shot = { name: string; query: string };
const shots: Shot[] = query
  ? [{ name: `${query.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}.jpg`, query }]
  : (JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')) as Shot[]).filter((s) => !only || s.name.includes(only) || s.query.includes(only));

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter((p): p is string => Boolean(p));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor<T>(what: string, probe: () => Promise<T | undefined>, ms = 15000): Promise<T> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const value = await probe();
      if (value !== undefined) return value;
    } catch {
      // not up yet
    }
    await sleep(150);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** A minimal Chrome DevTools Protocol client over the page's WebSocket. */
class Cdp {
  private next = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private listeners: Array<(method: string, params: any) => void> = [];
  private socket: WebSocket;
  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else if (msg.method) {
        for (const l of this.listeners) l(msg.method, msg.params);
      }
    });
  }
  static open(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.addEventListener('open', () => resolve(new Cdp(socket)));
      socket.addEventListener('error', () => reject(new Error(`cannot open ${url}`)));
    });
  }
  send(method: string, params: object = {}): Promise<any> {
    const id = this.next++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(listener: (method: string, params: any) => void) {
    this.listeners.push(listener);
  }
  close() {
    this.socket.close();
  }
}

const KEY_CODES: Record<string, number> = { Enter: 13, Space: 32, Escape: 27, Tab: 9, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

/** Press keys like a player: "Enter,ArrowRight*4,KeyE" (each press 160 ms apart). */
async function pressKeys(cdp: Cdp, list: string) {
  for (const part of list.split(',')) {
    const [code, times] = part.trim().split('*');
    const keyCode = KEY_CODES[code] ?? (code.startsWith('Key') ? code.charCodeAt(3) : 0);
    const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code;
    for (let i = 0; i < Number(times ?? 1); i += 1) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: keyCode });
      await sleep(60);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: keyCode });
      await sleep(160);
    }
  }
  await sleep(400);
}

async function main() {
  const chrome = CHROME_PATHS.find((p) => existsSync(p));
  if (!chrome) throw new Error('no Chrome or Edge found: set CHROME_PATH');
  mkdirSync(outDir, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'lantern-shots-'));
  const children: ChildProcess[] = [];
  try {
    children.push(spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(SERVE_PORT)], { stdio: 'ignore' }));
    children.push(
      spawn(chrome, [
        '--headless=new',
        `--remote-debugging-port=${DEBUG_PORT}`,
        `--user-data-dir=${profile}`,
        '--window-size=1280,800',
        '--force-device-scale-factor=1',
        '--hide-scrollbars',
        '--mute-audio',
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ], { stdio: 'ignore' }),
    );
    await waitFor('the game server', async () => ((await fetch(`http://127.0.0.1:${SERVE_PORT}/`)).ok ? true : undefined));
    const target = await waitFor('Chrome', async () => {
      const list = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json()) as Array<{ type: string; webSocketDebuggerUrl: string }>;
      return list.find((t) => t.type === 'page');
    });
    const cdp = await Cdp.open(target.webSocketDebuggerUrl);
    const problems: string[] = [];
    cdp.on((method, params) => {
      if (method === 'Runtime.exceptionThrown') problems.push(params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text);
      if (method === 'Runtime.consoleAPICalled' && (params.type === 'error' || params.type === 'warning')) {
        problems.push(params.args.map((a: any) => a.value ?? a.description).join(' '));
      }
    });
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    for (const shot of shots) {
      problems.length = 0;
      const started = Date.now();
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${SERVE_PORT}/${shot.query}` });
      if (keys) {
        await sleep(800);
        await pressKeys(cdp, keys);
      } else await waitFor(`${shot.name} to be ready`, async () => {
        if (problems.length > 0) throw Object.assign(new Error('page error'), { fatal: true });
        const r = await cdp.send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.shot', returnByValue: true });
        return r.result.value === 'ready' ? true : undefined;
      }, 120000).catch((err) => {
        if (problems.length > 0) throw new Error(`${shot.name}: ${problems.join('\n')}`);
        throw err;
      });
      let quality = 92;
      let bytes: Buffer;
      do {
        const shotData = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 } });
        bytes = Buffer.from(shotData.data, 'base64');
        quality -= 4;
      } while (bytes.length > MAX_BYTES && quality > 40);
      writeFileSync(join(outDir, shot.name), bytes);
      console.log(`${shot.name}: ${(bytes.length / 1024).toFixed(0)} KiB at quality ${quality + 4}, ${Date.now() - started} ms${problems.length ? `\n  ${problems.join('\n  ')}` : ''}`);
    }
    cdp.close();
  } finally {
    for (const child of children) child.kill();
    await sleep(300);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome may still hold its profile for a moment; the OS temp cleaner takes it.
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
