// AI used
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = 3000, ROOT = __dirname;
const UF = path.join(ROOT, 'users.json'), DF = path.join(ROOT, 'data.json');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const blocked = ['users.json', 'data.json', 'server.js', 'package.json', 'package-lock.json'];

const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const wr = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
const sessions = new Map();
const out = (res, code, obj, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(obj)); };
const fail = (res, code, msg) => out(res, code, { error: msg });
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1)]; }));
const readBody = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });
const str = v => String(v ?? '').trim();
const num = v => Number(v) || 0;
const fields = b => ({
  name: str(b.name), category: str(b.category) || 'General', code: str(b.code),
  quantity: Math.max(0, Math.floor(num(b.quantity))),
  purchase_price: num(b.purchase_price), selling_price: num(b.selling_price),
  low_stock: b.low_stock === '' || b.low_stock == null ? 5 : Math.max(0, Math.floor(num(b.low_stock)))
});
const startSession = (userId, remember) => {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions.set(sid, userId);
  return { 'Set-Cookie': `sid=${sid}; HttpOnly; Path=/; SameSite=Lax${remember ? '; Max-Age=2592000' : ''}` };
};

async function api(req, res, u, p, m) {
  const b = m === 'GET' || m === 'DELETE' ? {} : await readBody(req);

  // ---- Sign up (saves the user, logs them in, then the page goes to home.html) ----
  if (p === '/api/signup' && m === 'POST') {
    const name = str(b.name), phone = str(b.phone), email = str(b.email).toLowerCase(), business = str(b.business), password = String(b.password || '');
    if (!name || !email || !business || !password) return fail(res, 400, 'Please fill in all fields.');
    if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters.');
    const users = rd(UF, []);
    if (users.some(x => x.email === email)) return fail(res, 409, 'This email is already registered. Please log in.');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const user = { id: Date.now(), name, phone, email, business, salt, hash, createdAt: new Date().toISOString() };
    users.push(user);
    wr(UF, users);
    console.log('New user saved:', email);
    return out(res, 201, { ok: true }, startSession(user.id, false));
  }

  // ---- Log in ----
  if (p === '/api/login' && m === 'POST') {
    const email = str(b.email).toLowerCase(), user = rd(UF, []).find(x => x.email === email);
    const ok = user && crypto.timingSafeEqual(Buffer.from(user.hash, 'hex'), crypto.scryptSync(String(b.password || ''), user.salt, 64));
    if (!ok) return fail(res, 401, 'Incorrect email or password.');
    return out(res, 200, { ok: true }, startSession(user.id, b.remember));
  }

  // ---- Log out ----
  if (p === '/api/logout') {
    sessions.delete(cookies(req).sid);
    return out(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
  }

  // ---- Everything below needs a logged-in user ----
  const user = rd(UF, []).find(x => x.id === sessions.get(cookies(req).sid));
  if (!user) return fail(res, 401, 'Please log in first.');
  if (p === '/api/me') return out(res, 200, { name: user.name, business: user.business, email: user.email, phone: user.phone });

  const D = rd(DF, { products: [], sales: [] });
  const mine = D.products.filter(x => x.uid === user.id);
  const sales = D.sales.filter(x => x.uid === user.id);

  if (p === '/api/stats') return out(res, 200, {
    products: mine.length,
    units: sales.reduce((a, x) => a + x.quantity, 0),
    revenue: sales.reduce((a, x) => a + x.total, 0),
    low: mine.filter(x => x.quantity <= x.low_stock).length
  });

  // ---- Products ----
  if (p === '/api/products' && m === 'GET') return out(res, 200, mine);
  if (p === '/api/products' && m === 'POST') {
    const f = fields(b);
    if (!f.name) return fail(res, 400, 'Enter a product name.');
    const prod = { id: Date.now(), uid: user.id, ...f };
    D.products.push(prod); wr(DF, D);
    return out(res, 201, prod);
  }
  const pm = p.match(/^\/api\/products\/(\d+)(\/quantity)?$/);
  if (pm) {
    const prod = mine.find(x => x.id == pm[1]);
    if (!prod) return fail(res, 404, 'Product not found.');
    if (m === 'PUT') { Object.assign(prod, fields(b)); if (!prod.name) return fail(res, 400, 'Enter a product name.'); }
    else if (m === 'PATCH' && pm[2]) prod.quantity = Math.max(0, prod.quantity + (num(b.delta) > 0 ? 1 : -1));
    else if (m === 'DELETE') D.products = D.products.filter(x => x !== prod);
    else return fail(res, 405, 'Not allowed.');
    wr(DF, D);
    return out(res, 200, { ok: true });
  }

  // ---- Sales ----
  if (p === '/api/sales' && m === 'GET') {
    const from = u.searchParams.get('from'), to = u.searchParams.get('to');
    const L = sales.filter(x => (!from || x.created_at.slice(0, 10) >= from) && (!to || x.created_at.slice(0, 10) <= to))
      .sort((a, c) => c.created_at.localeCompare(a.created_at));
    return out(res, 200, L);
  }
  if (p === '/api/sales' && m === 'POST') {
    const prod = mine.find(x => x.id == b.product_id), q = Math.floor(num(b.quantity));
    if (!prod) return fail(res, 400, 'Choose a product.');
    if (q < 1) return fail(res, 400, 'Enter a quantity of at least 1.');
    if (q > prod.quantity) return fail(res, 400, 'Only ' + prod.quantity + ' left in stock.');
    prod.quantity -= q;
    D.sales.push({ id: Date.now(), uid: user.id, product_id: prod.id, product_name: prod.name, quantity: q, unit_price: prod.selling_price, total: q * prod.selling_price, created_at: new Date().toISOString() });
    wr(DF, D);
    return out(res, 201, { ok: true });
  }

  // ---- News (sample articles) ----
  if (p === '/api/news') {
    const d = n => new Date(Date.now() - n * 864e5).toISOString();
    return out(res, 200, { sample: true, articles: [
      { category: 'Startups', date: d(1), title: 'How small shops can plan their first year', summary: 'A sample article about budgeting, stock and pricing for new businesses.', url: '#' },
      { category: 'Finance', date: d(2), title: 'Understanding margins on your products', summary: 'A sample article about purchase price, selling price and profit.', url: '#' },
      { category: 'Technology', date: d(3), title: 'Digital payments for small merchants', summary: 'A sample article about accepting QR and wallet payments.', url: '#' }
    ] });
  }

  return fail(res, 404, 'Not found.');
}

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost'), p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) return await api(req, res, u, p, req.method);
    const file = path.join(ROOT, path.normalize(p === '/' ? '/welcome.html' : p));
    if (!file.startsWith(ROOT) || blocked.includes(path.basename(file))) { res.writeHead(404); return res.end('Not found'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  } catch (e) { console.error(e); fail(res, 500, 'Server error: ' + e.message); }
}).listen(PORT, () => console.log('Running at http://localhost:' + PORT));