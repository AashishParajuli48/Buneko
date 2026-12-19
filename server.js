const express = require('express'), session = require('express-session'), Database = require('better-sqlite3');
const bcrypt = require('bcryptjs'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const app = express(), PORT = process.env.PORT || 3000;

fs.mkdirSync(path.join(__dirname, 'database'), { recursive: true });
const db = new Database(path.join(__dirname, 'database', 'buneko.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,phone TEXT NOT NULL,email TEXT NOT NULL UNIQUE,business TEXT NOT NULL,password TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),code TEXT NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,quantity INTEGER NOT NULL DEFAULT 0,purchase_price REAL NOT NULL DEFAULT 0,selling_price REAL NOT NULL DEFAULT 0,low_stock INTEGER NOT NULL DEFAULT 5,UNIQUE(user_id,code));
CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),product_id INTEGER,product_name TEXT NOT NULL,quantity INTEGER NOT NULL,unit_price REAL NOT NULL,total REAL NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_sales_user ON sales(user_id,created_at);`);

app.use(express.json({ limit: '100kb' }));
app.use(session({
  name: 'buneko.sid', secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));

const auth = (req, res, next) => req.session.uid ? next() : res.status(401).json({ error: 'Please log in first.' });
const guard = (req, res, next) => { res.set('Cache-Control', 'no-store'); req.session.uid ? next() : res.redirect('/login.html'); };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PHONE = /^\+?[0-9][0-9\s-]{6,14}$/;
const str = (v, max = 100) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

// ---------- Auth ----------
app.post('/api/signup', (req, res) => {
  const b = req.body || {}, name = str(b.name), phone = str(b.phone, 20), email = str(b.email, 120).toLowerCase(), business = str(b.business), pw = b.password;
  if (name.length < 2) return bad(res, 'Please enter your full name.');
  if (!PHONE.test(phone)) return bad(res, 'Please enter a valid phone number.');
  if (!EMAIL.test(email)) return bad(res, 'Please enter a valid email address.');
  if (business.length < 2) return bad(res, 'Please enter your business name.');
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 72 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return bad(res, 'Password must be 8-72 characters with at least one letter and one number.');
  if (pw !== b.confirm) return bad(res, 'Passwords do not match.');
  if (!b.terms) return bad(res, 'Please accept the Terms and Conditions.');
  try {
    if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return bad(res, 'An account with this email already exists. Try logging in.', 409);
    db.prepare('INSERT INTO users(name,phone,email,business,password) VALUES(?,?,?,?,?)').run(name, phone, email, business, bcrypt.hashSync(pw, 12));
    res.json({ ok: true });
  } catch (err) {
    // A unique constraint can still happen if two signup requests race.
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return bad(res, 'An account with this email already exists. Try logging in.', 409);
    console.error('Signup failed:', err);
    return bad(res, 'We could not create your account right now. Please try again.', 500);
  }
});

app.post('/api/login', (req, res) => {
  const email = str(req.body.email, 120).toLowerCase(), pw = req.body.password;
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!u || typeof pw !== 'string' || !bcrypt.compareSync(pw, u.password)) return bad(res, 'Incorrect email or password.', 401);
  req.session.regenerate(err => {
    if (err) return bad(res, 'Login failed. Please try again.', 500);
    req.session.uid = u.id;
    if (req.body.remember) req.session.cookie.maxAge = 30 * 24 * 3600 * 1000;
    res.json({ ok: true });
  });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => { res.clearCookie('buneko.sid'); res.json({ ok: true }); }));
app.get('/api/me', auth, (req, res) => {
  const u = db.prepare('SELECT name,email,phone,business FROM users WHERE id=?').get(req.session.uid);
  u ? res.json(u) : bad(res, 'Please log in first.', 401);
});

// ---------- Products ----------
function prod(b) {
  const name = str(b.name), category = str(b.category, 50), code = str(b.code, 30);
  const q = Number(b.quantity), pp = Number(b.purchase_price), sp = Number(b.selling_price);
  const ls = b.low_stock === '' || b.low_stock == null ? 5 : Number(b.low_stock);
  if (!name) return { e: 'Product name is required.' };
  if (!category) return { e: 'Product category is required.' };
  if (!Number.isInteger(q) || q < 0) return { e: 'Quantity must be a whole number, 0 or more.' };
  if (!(pp >= 0) || !(sp >= 0)) return { e: 'Prices must be numbers, 0 or more.' };
  if (!Number.isInteger(ls) || ls < 0) return { e: 'Low-stock level must be a whole number, 0 or more.' };
  return { v: { name, category, code, q, pp, sp, ls } };
}
app.get('/api/products', auth, (req, res) => res.json(db.prepare('SELECT * FROM products WHERE user_id=? ORDER BY name COLLATE NOCASE').all(req.session.uid)));
app.post('/api/products', auth, (req, res) => {
  const { e, v } = prod(req.body); if (e) return bad(res, e);
  try {
    const r = db.prepare('INSERT INTO products(user_id,code,name,category,quantity,purchase_price,selling_price,low_stock) VALUES(?,?,?,?,?,?,?,?)')
      .run(req.session.uid, v.code || 'TMP' + Date.now(), v.name, v.category, v.q, v.pp, v.sp, v.ls);
    if (!v.code) db.prepare('UPDATE products SET code=? WHERE id=?').run('P-' + String(r.lastInsertRowid).padStart(4, '0'), r.lastInsertRowid);
    res.json({ id: r.lastInsertRowid });
  } catch (x) { bad(res, 'That Product ID is already used by another product.', 409); }
});
app.put('/api/products/:id', auth, (req, res) => {
  const { e, v } = prod(req.body); if (e) return bad(res, e);
  const cur = db.prepare('SELECT code FROM products WHERE id=? AND user_id=?').get(req.params.id, req.session.uid);
  if (!cur) return bad(res, 'Product not found.', 404);
  try {
    db.prepare('UPDATE products SET code=?,name=?,category=?,quantity=?,purchase_price=?,selling_price=?,low_stock=? WHERE id=? AND user_id=?')
      .run(v.code || cur.code, v.name, v.category, v.q, v.pp, v.sp, v.ls, req.params.id, req.session.uid);
    res.json({ ok: true });
  } catch (x) { bad(res, 'That Product ID is already used by another product.', 409); }
});
app.patch('/api/products/:id/quantity', auth, (req, res) => {
  const d = Number(req.body.delta);
  if (!Number.isInteger(d)) return bad(res, 'Invalid quantity change.');
  const r = db.prepare('UPDATE products SET quantity=MAX(0,quantity+?) WHERE id=? AND user_id=?').run(d, req.params.id, req.session.uid);
  r.changes ? res.json({ ok: true }) : bad(res, 'Product not found.', 404);
});
app.delete('/api/products/:id', auth, (req, res) => {
  const r = db.prepare('DELETE FROM products WHERE id=? AND user_id=?').run(req.params.id, req.session.uid);
  r.changes ? res.json({ ok: true }) : bad(res, 'Product not found.', 404);
});

// ---------- Sales ----------
app.get('/api/sales', auth, (req, res) => {
  let sql = 'SELECT * FROM sales WHERE user_id=?'; const a = [req.session.uid], D = /^\d{4}-\d\d-\d\d$/;
  if (D.test(req.query.from)) { sql += ' AND substr(created_at,1,10)>=?'; a.push(req.query.from); }
  if (D.test(req.query.to)) { sql += ' AND substr(created_at,1,10)<=?'; a.push(req.query.to); }
  res.json(db.prepare(sql + ' ORDER BY id DESC').all(...a));
});
app.post('/api/sales', auth, (req, res) => {
  const qty = Number(req.body.quantity), pid = Number(req.body.product_id);
  if (!Number.isInteger(qty) || qty < 1) return bad(res, 'Quantity sold must be a whole number of 1 or more.');
  const tx = db.transaction(() => {
    const p = db.prepare('SELECT * FROM products WHERE id=? AND user_id=?').get(pid, req.session.uid);
    if (!p) throw new Error('Please choose a product from your inventory.');
    if (p.quantity < qty) throw new Error(`Only ${p.quantity} of "${p.name}" in stock.`);
    db.prepare('UPDATE products SET quantity=quantity-? WHERE id=?').run(qty, p.id);
    db.prepare('INSERT INTO sales(user_id,product_id,product_name,quantity,unit_price,total,created_at) VALUES(?,?,?,?,?,?,?)')
      .run(req.session.uid, p.id, p.name, qty, p.selling_price, +(qty * p.selling_price).toFixed(2), new Date().toISOString());
  });
  try { tx(); res.json({ ok: true }); } catch (x) { bad(res, x.message); }
});
app.get('/api/stats', auth, (req, res) => {
  const u = req.session.uid;
  const p = db.prepare('SELECT COUNT(*) products, COALESCE(SUM(quantity<=low_stock),0) low FROM products WHERE user_id=?').get(u);
  const s = db.prepare('SELECT COUNT(*) transactions, COALESCE(SUM(quantity),0) units, COALESCE(SUM(total),0) revenue FROM sales WHERE user_id=?').get(u);
  res.json({ ...p, ...s });
});

// ---------- News (sample content; replace getNews with a real news API call) ----------
async function getNews() {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const A = [
    ['Startup News', 'How to test a business idea before spending money', 'Talk to ten possible customers, sell a small first batch, and measure interest before you invest in stock or a shop.', 1],
    ['Entrepreneurship', 'Five habits of founders who keep going', 'Daily check-ins, simple record keeping, and learning from every customer complaint set steady founders apart.', 2],
    ['Finance and Economy', 'Cash flow versus profit: why both matter', 'A business can be profitable on paper and still run out of cash. Learn how to track money in and money out each week.', 3],
    ['Technology and Innovation', 'Simple digital tools that save small businesses hours', 'Digital payments, shared spreadsheets and messaging apps can replace piles of paper and repeated phone calls.', 4],
    ['Small Business Tips', 'Setting prices that cover your costs and your time', 'Start from what each item costs you, add overhead and your time, then compare with what customers are willing to pay.', 5],
    ['Small Business Tips', 'A simple way to avoid running out of best sellers', 'Set a low-stock level for each product and reorder when you reach it. Buneko highlights these products for you.', 6],
    ['Startup News', 'Choosing a business name customers remember', 'Short, easy to spell and easy to say aloud. Check that the name is free before printing signs or bags.', 7],
    ['Finance and Economy', 'Keeping personal and business money separate', 'Separate accounts make it easier to see real profit, plan taxes and apply for loans later.', 8],
    ['Technology and Innovation', 'Using social media to reach your first 100 customers', 'Share real photos, answer questions quickly and ask happy customers to recommend you to friends.', 9]
  ];
  return { sample: true, articles: A.map(([category, title, summary, n], i) => ({ id: i + 1, category, title, summary, date: day(n), url: '#' })) };
}
app.get('/api/news', auth, async (req, res) => res.json(await getNews()));

// ---------- Pages & static files ----------
const send = p => (q, r) => r.sendFile(path.join(__dirname, p + '.html'));
['welcome', 'features', 'signup', 'login'].forEach(p => app.get('/' + p + '.html', send(p)));
['home', 'inventory', 'sales', 'news'].forEach(p => app.get('/' + p + '.html', guard, send(p)));
app.get('/', (q, r) => r.redirect('/welcome.html'));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/api', (q, r) => bad(r, 'Not found.', 404));
app.use((q, r) => r.status(404).redirect('/welcome.html'));
app.use((err, q, r, n) => {
  console.error('Request failed:', err);
  if (r.headersSent) return n(err);
  bad(r, 'Something went wrong on our side. Please check the server and try again.', 500);
});

app.listen(PORT, () => console.log(`Buneko is running at http://localhost:${PORT}`));
