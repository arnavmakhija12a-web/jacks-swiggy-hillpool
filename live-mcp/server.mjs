// HillPool live mode: serves the prototype on http://localhost:5173 and makes
// REAL, READ-ONLY calls to Swiggy's Food MCP server for the signed-in student.
// It never calls cart or order tools, so it cannot place an order.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { UnauthorizedError } from '@modelcontextprotocol/sdk/client/auth.js';

const PORT = 5173;
const ORIGIN = `http://localhost:${PORT}`;
const MCP_URL = new URL(process.env.SWIGGY_MCP_URL || 'https://mcp.swiggy.com/food');
const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const READ_ONLY = new Set(['get_addresses', 'search_restaurants', 'get_restaurant_menu', 'search_menu']);

// OAuth 2.1 + PKCE with dynamic client registration, kept in memory only.
const mem = {};
const provider = {
  get redirectUrl() { return `${ORIGIN}/callback`; },
  get clientMetadata() {
    return { client_name: 'HillPool prototype (local)', redirect_uris: [`${ORIGIN}/callback`],
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: 'mcp:tools' };
  },
  clientInformation: () => mem.client,
  saveClientInformation: (c) => { mem.client = c; },
  tokens: () => mem.tokens,
  saveTokens: (t) => { mem.tokens = t; },
  redirectToAuthorization: (url) => { mem.authUrl = url.toString(); },
  saveCodeVerifier: (v) => { mem.verifier = v; },
  codeVerifier: () => mem.verifier,
};

let client = null, transport = null, tools = [];
async function connect() {
  transport = new StreamableHTTPClientTransport(MCP_URL, { authProvider: provider });
  const c = new Client({ name: 'hillpool-prototype', version: '1.0.0' });
  await c.connect(transport);
  client = c;
  tools = (await c.listTools()).tools.map(t => ({ name: t.name, input: t.inputSchema }));
  console.log('Connected to Swiggy MCP. Tools:', tools.map(t => t.name).join(', '));
}

async function call(name, args) {
  if (!READ_ONLY.has(name)) throw new Error(`${name} is not allowed in this demo`);
  if (!client) throw new Error('Not signed in');
  const t0 = Date.now();
  const r = await client.callTool({ name, arguments: args });
  return { tool: name, args, ms: Date.now() - t0, isError: !!r.isError,
    data: r.structuredContent ?? (r.content || []).map(x => x.text ?? x).join('\n') };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css' };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };

http.createServer(async (req, res) => {
  const u = new URL(req.url, ORIGIN);
  try {
    if (u.pathname === '/api/status') return send(res, 200, { connected: !!client, tools });
    if (u.pathname === '/auth/start') {
      try { if (!client) await connect(); res.writeHead(302, { Location: '/?live=1' }); return res.end(); }
      catch (e) {
        if (e instanceof UnauthorizedError && mem.authUrl) { res.writeHead(302, { Location: mem.authUrl }); return res.end(); }
        throw e;
      }
    }
    if (u.pathname === '/callback') {
      const code = u.searchParams.get('code');
      if (!code) return send(res, 400, `Sign-in failed: ${u.searchParams.get('error') || 'no code'}`, 'text/plain');
      await transport.finishAuth(code);
      await connect();
      res.writeHead(302, { Location: '/?live=1' }); return res.end();
    }
    if (u.pathname.startsWith('/api/call/')) {
      const name = u.pathname.slice('/api/call/'.length);
      const args = JSON.parse(u.searchParams.get('args') || '{}');
      return send(res, 200, await call(name, args));
    }
    // static files from the repo root; the page gets live.js injected
    let p = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
    let body = await readFile(file);
    if (extname(file) === '.html') {
      body = body.toString()
        .replace('function log(k,tool,args,res){', 'function log(k,tool,args,res){if(window.HPF&&window.HPF(k,tool))return;')
        .replace(/\nreset\(\);render\(\);\n\}/, '\nreset();render();\nwindow.HP={RESTS,IMG,S,render,log,go,toast};\n}')
        .replace('</body>', '<script src="/live-mcp/live.js"></script></body>');
    }
    send(res, 200, body, TYPES[extname(file)] || 'application/octet-stream');
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e.message || e) });
  }
}).listen(PORT, () => console.log(`HillPool live mode: open ${ORIGIN}`));
