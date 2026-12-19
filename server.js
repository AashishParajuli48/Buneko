const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = 3000, ROOT = __dirname, DB = path.join(ROOT, 'users.json');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return []; } };
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/signup') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { name, email, password } = JSON.parse(body || '{}');
        if (!name || !email || !password) return send(res, 400, { message: 'Fill in all fields.' });
        if (password.length < 6) return send(res, 400, { message: 'Password must be at least 6 characters.' });
        const users = load(), mail = email.trim().toLowerCase();
        if (users.some(u => u.email === mail)) return send(res, 409, { message: 'This email is already registered.' });
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = crypto.scryptSync(password, salt, 64).toString('hex');
        users.push({ id: Date.now(), name: name.trim(), email: mail, salt, hash, createdAt: new Date().toISOString() });
        fs.writeFileSync(DB, JSON.stringify(users, null, 2));
        send(res, 201, { message: 'Account created. You can log in now.' });
      } catch (e) { console.error(e); send(res, 500, { message: 'Server error: ' + e.message }); }
    });
    return;
  }
  let p = req.url.split('?')[0]; if (p === '/') p = '/index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || file === DB || file === __filename) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('Running at http://localhost:' + PORT));