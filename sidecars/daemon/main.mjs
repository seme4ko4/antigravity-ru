#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');
const LOG_FILE = path.join(PLUGIN_ROOT, 'daemon.log');
const PID_FILE = path.join(PLUGIN_ROOT, '.daemon.pid');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try { fs.appendFileSync(LOG_FILE, line, 'utf8'); } catch {}
}

function getPortFilePath() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  return path.join(os.homedir(), '.config', 'Antigravity', 'DevToolsActivePort');
}

function readCdpPort() {
  try {
    const raw = fs.readFileSync(getPortFilePath(), 'utf8');
    const port = parseInt(raw.split(/\r?\n/)[0].trim(), 10);
    return Number.isInteger(port) && port > 0 ? port : null;
  } catch {
    return null;
  }
}

function buildMainExpression() {
  const rt = fs.readFileSync(path.join(PLUGIN_ROOT, 'vendor', 'host-i18n', 'host-i18n-runtime.js'), 'utf8');
  const dict = fs.readFileSync(path.join(PLUGIN_ROOT, 'vendor', 'host-i18n', 'ru.json'), 'utf8');
  return `(() => {
    try {
      if (window.self !== window.top) return { ok: false, status: 'subframe' };
      const existing = window.__agPrismHostI18n;
      if (existing && existing.__ruStandalone === true && typeof existing.getStatus === 'function') {
        const st = existing.getStatus();
        if (st && st.status === 'active') return { ok: true, reused: true, ...st };
      }
      try { existing?.destroy?.(); } catch {}
      ${rt};
      const factory = window.__agPrismHostI18nFactory || globalThis.__agPrismHostI18nFactory;
      if (!factory || typeof factory.mountHostI18n !== 'function') return { ok: false, status: 'factory-missing' };
      const inst = factory.mountHostI18n({
        root: window,
        doc: document,
        mode: 'on',
        locale: 'ru',
        dict: ${dict},
      });
      if (inst && typeof inst === 'object') inst.__ruStandalone = true;
      return { ok: true, ...(inst?.getStatus?.() || { status: 'active' }) };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  })()`;
}

function buildSwarmExpression() {
  const rt = fs.readFileSync(path.join(PLUGIN_ROOT, 'vendor', 'host-i18n', 'swarm-i18n-runtime.js'), 'utf8');
  const dict = fs.readFileSync(path.join(PLUGIN_ROOT, 'vendor', 'host-i18n', 'swarm-ru.json'), 'utf8');
  return `(() => {
    try {
      const existing = window.__agPrismSwarmI18n;
      if (existing && existing.__ruStandalone === true && typeof existing.getStatus === 'function') {
        const st = existing.getStatus();
        if (st && st.status === 'active') return { ok: true, reused: true, ...st };
      }
      try { existing?.destroy?.(); } catch {}
      ${rt};
      const factory = window.__agPrismSwarmI18nFactory || globalThis.__agPrismSwarmI18nFactory;
      if (!factory || typeof factory.mountSwarmI18n !== 'function') return { ok: false, status: 'factory-missing' };
      const inst = factory.mountSwarmI18n({ root: window, doc: document, dict: ${dict} });
      if (inst && typeof inst === 'object') inst.__ruStandalone = true;
      return { ok: true, ...(inst?.getStatus?.() || { status: 'active' }) };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  })()`;
}

class CdpConn {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.onEvent = null;
    this.closed = false;
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || ''));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject, timer } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          clearTimeout(timer);
          if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
          else resolve(msg.result);
        } else if (msg.method && this.onEvent) {
          this.onEvent(msg.method, msg.params);
        }
      } catch {}
    });
    this.ws.addEventListener('close', () => {
      this.closed = true;
      for (const { reject, timer } of this.pending.values()) {
        clearTimeout(timer);
        reject(new Error('closed'));
      }
      this.pending.clear();
    });
  }
  send(method, params = {}, timeoutMs = 5000) {
    if (this.closed) return Promise.reject(new Error('closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

const sessions = new Map();
let mainExpr = '';
let swarmExpr = '';

function isMainTarget(t) {
  if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
  const u = String(t.url || '');
  if (!u || u.startsWith('devtools://') || u.startsWith('chrome-extension://')) return false;
  return /antigravity/i.test(String(t.title || '')) || /^https:\/\/127\.0\.0\.1:|^vscode-file:|^file:/i.test(u);
}

function isSwarmTarget(t) {
  return Boolean(t && t.webSocketDebuggerUrl && /^plugin:\/\/swarm--swarm_board-\d+/i.test(String(t.url || '')));
}

async function ensureTarget(t) {
  const wsUrl = t.webSocketDebuggerUrl;
  const existing = sessions.get(wsUrl);
  if (existing && !existing.closed) return;
  const isSwarm = isSwarmTarget(t);
  const expr = isSwarm ? swarmExpr : mainExpr;
  const conn = new CdpConn(wsUrl);
  sessions.set(wsUrl, conn);
  try {
    await conn.ready;
    await conn.send('Page.enable').catch(() => {});
    await conn.send('Page.addScriptToEvaluateOnNewDocument', { source: expr }).catch(() => {});
    const res = await conn.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    log(`[+] Attached (${isSwarm ? 'swarm' : 'main'}): ${t.title || t.url} -> ${JSON.stringify(res?.result?.value || {})}`);
    conn.onEvent = (method) => {
      if (method === 'Page.loadEventFired' || method === 'Page.domContentLoadedEventFired') {
        void conn.send('Runtime.evaluate', { expression: expr, returnByValue: true }).catch(() => {});
      }
    };
  } catch (err) {
    log(`[!] Attach failed (${t.title || t.url}): ${err.message}`);
    conn.close();
    sessions.delete(wsUrl);
  }
}

async function poll() {
  const port = readCdpPort();
  if (!port) return;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return;
    const targets = await res.json();
    const liveUrls = new Set();
    for (const t of targets) {
      if (isMainTarget(t) || isSwarmTarget(t)) {
        liveUrls.add(t.webSocketDebuggerUrl);
        await ensureTarget(t);
      }
    }
    for (const [url, conn] of sessions.entries()) {
      if (!liveUrls.has(url) || conn.closed) {
        conn.close();
        sessions.delete(url);
      }
    }
  } catch {}
}

function main() {
  mainExpr = buildMainExpression();
  swarmExpr = buildSwarmExpression();
  try { fs.writeFileSync(PID_FILE, JSON.stringify({ pid: process.pid, startedAt: Date.now() }), 'utf8'); } catch {}
  log(`[boot] antigravity-ru daemon started (pid=${process.pid})`);
  void poll();
  const timer = setInterval(() => void poll(), 2500);
  const cleanup = () => {
    clearInterval(timer);
    for (const conn of sessions.values()) conn.close();
    sessions.clear();
    try { fs.unlinkSync(PID_FILE); } catch {}
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

main();
