// API do calendário: sem dependências externas.
// GET /api/events é público; POST/PUT/DELETE exigem JWT (HS256).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const SECRET = process.env.JWT_SECRET || 'dev';
const USER = process.env.ADMIN_USER || 'carol';
const PASS = process.env.ADMIN_PASS || 'senha-local-123';
const DATA = path.join(process.env.DATA_DIR || __dirname, 'events.json');
const PUB = path.join(__dirname, 'public');

const load = () => { try { return JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { return []; } };
const save = ev => { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA, JSON.stringify(ev, null, 2)); };

const b64 = b => Buffer.from(b).toString('base64url');
function sign(payload) {
  const h = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), p = b64(JSON.stringify(payload));
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`;
}
function verify(tok) {
  const [h, p, s] = (tok || '').split('.');
  if (!s) return null;
  const exp = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url');
  if (s.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
  const data = JSON.parse(Buffer.from(p, 'base64url'));
  return data.exp > Date.now() / 1000 ? data : null;
}
const safeEq = (a, b) => { const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(x, y); };

const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise(r => { let d = ''; req.on('data', c => { d += c; if (d.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch { r({}); } }); });
const valid = e => typeof e.title === 'string' && e.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  if (p === '/api/login' && req.method === 'POST') {
    const { user = '', pass = '' } = await body(req);
    if (safeEq(user, USER) && safeEq(pass, PASS)) return send(res, 200, { token: sign({ sub: user, exp: Math.floor(Date.now() / 1000) + 3600 }) });
    return send(res, 401, { error: 'usuário ou senha inválidos' });
  }
  if (p === '/api/events' && req.method === 'GET') return send(res, 200, load());
  if (p.startsWith('/api/events')) {
    const who = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!who) return send(res, 401, { error: 'login necessário' });
    const ev = load(), id = p.split('/')[3];
    if (req.method === 'POST' && !id) {
      const b = await body(req); if (!valid(b)) return send(res, 400, { error: 'título e data obrigatórios' });
      const e = { id: crypto.randomUUID(), title: b.title.trim().slice(0, 100), date: b.date, time: (b.time || '').slice(0, 5), by: who.sub };
      ev.push(e); save(ev); return send(res, 201, e);
    }
    const i = ev.findIndex(e => e.id === id);
    if (i < 0) return send(res, 404, { error: 'evento não encontrado' });
    if (req.method === 'PUT') {
      const b = await body(req); if (!valid(b)) return send(res, 400, { error: 'título e data obrigatórios' });
      Object.assign(ev[i], { title: b.title.trim().slice(0, 100), date: b.date, time: (b.time || '').slice(0, 5) }); save(ev); return send(res, 200, ev[i]);
    }
    if (req.method === 'DELETE') { ev.splice(i, 1); save(ev); return send(res, 204, {}); }
    return send(res, 405, { error: 'método não permitido' });
  }
  // arquivos estáticos
  const f = path.join(PUB, path.normalize(p === '/' ? '/index.html' : p));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(3000, () => console.log('calendario na porta 3000'));
