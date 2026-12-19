const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'Rs ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const fdate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const page = document.body.dataset.page;
const LOGO = '<a class="logo" href="welcome.html"><span>B</span>Buneko</a>';

function toast(msg, type = 'ok') {
  let t = $('#toasts'); if (!t) { t = document.createElement('div'); t.id = 'toasts'; document.body.append(t); }
  const e = document.createElement('div'); e.className = 'toast ' + type; e.textContent = msg; t.append(e); setTimeout(() => e.remove(), 3800);
}
async function api(url, method = 'GET', body) {
  let r;
  try {
    r = await fetch(url, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach Buneko. Start the server with “npm start” and open http://localhost:3000.');
  }
  let d = {}; try { d = await r.json(); } catch {}
  if (r.status === 401 && !url.includes('/login')) { location.href = 'login.html'; throw new Error('Please log in first.'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
  return d;
}
const empty = (icon, t, d, href, l) => `<div class="empty"><div>${icon}</div><b>${t}</b><p>${d}</p>${href ? `<a class="btn sm" href="${href}">${l}</a>` : ''}</div>`;
const badge = k => `<span class="badge ${k[0]}">${k[1]}</span>`;
const status = p => p.quantity <= 0 ? ['out', 'Out of stock'] : p.quantity <= p.low_stock ? ['low', 'Low stock'] : ['ok', 'In stock'];
const statCards = a => a.map(([i, l, v, c]) => `<div class="card stat ${c || ''}"><i>${i}</i><span>${l}</span><b>${v}</b></div>`).join('');
const iso = d => d.toISOString().slice(0, 10);
const lastDays = n => Array.from({ length: n }, (_, i) => iso(new Date(Date.now() - (n - 1 - i) * 864e5)));
function rangeDays(from, to) { const a = [], e = new Date(to + 'T00:00:00Z'); for (let d = new Date(from + 'T00:00:00Z'); d <= e && a.length < 62; d.setUTCDate(d.getUTCDate() + 1)) a.push(iso(d)); return a; }
const charts = {};
function dayChart(id, sales, days) {
  const m = {}; sales.forEach(s => { const d = s.created_at.slice(0, 10); m[d] = (m[d] || 0) + s.total; });
  charts[id]?.destroy();
  charts[id] = new Chart($('#' + id), { type: 'bar', data: { labels: days.map(d => d.slice(5)), datasets: [{ label: 'Revenue (Rs)', data: days.map(d => m[d] || 0), backgroundColor: '#16c172', borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } });
}

// ---------- Shells ----------
function publicShell() {
  document.body.insertAdjacentHTML('afterbegin', `<header class="nav">${LOGO}<button class="burger" aria-label="Open menu">☰</button><nav><a href="welcome.html">Home</a><a href="features.html">Features</a><a href="login.html">Log in</a><a class="btn" href="signup.html">Sign up</a></nav></header>`);
  $('.burger').onclick = () => $('.nav').classList.toggle('open');
  document.body.insertAdjacentHTML('beforeend', `<footer class="foot"><div>${LOGO}<p>Build, manage and grow your business.</p></div><div>© ${new Date().getFullYear()} Buneko</div></footer>`);
}
async function shell() {
  const me = await api('/api/me');
  const nav = [['home', '🏠', 'Home'], ['inventory', '📦', 'Inventory'], ['sales', '💰', 'Sales'], ['news', '📰', 'Business News']];
  $('#side').innerHTML = `${LOGO}<nav>${nav.map(([p, i, l]) => `<a href="${p}.html" class="${p === page ? 'on' : ''}">${i} ${l}</a>`).join('')}<a href="#" id="settings">⚙️ Settings</a><a href="#" id="logout">🚪 Logout</a></nav><div class="who"><b>${esc(me.name)}</b><br>${esc(me.business)}</div>`;
  document.body.insertAdjacentHTML('afterbegin', `<div class="top"><button id="menu" aria-label="Open menu">☰</button>${LOGO}</div>`);
  document.body.insertAdjacentHTML('beforeend', `<dialog id="sd"><h2>Your account</h2><p class="sub">These details were saved when you signed up.</p><div class="li"><span>Name</span><b>${esc(me.name)}</b></div><div class="li"><span>Business</span><b>${esc(me.business)}</b></div><div class="li"><span>Email</span><b>${esc(me.email)}</b></div><div class="li"><span>Phone</span><b>${esc(me.phone)}</b></div><div class="row end"><button class="btn grey" id="sdc">Close</button></div></dialog>`);
  $('#menu').onclick = () => $('#side').classList.toggle('show');
  $('#settings').onclick = e => { e.preventDefault(); $('#sd').showModal(); }; $('#sdc').onclick = () => $('#sd').close();
  $('#logout').onclick = async e => { e.preventDefault(); try { await api('/api/logout', 'POST'); } finally { location.href = 'login.html'; } };
  return me;
}
function pwToggles() { $$('.pw-toggle').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'Show' : 'Hide'; }); }

// ---------- Auth ----------
const rules = {
  name: v => v.trim().length < 2 && 'Enter your full name.',
  phone: v => !/^\+?[0-9][0-9\s-]{6,14}$/.test(v.trim()) && 'Enter a valid phone number, for example 98XXXXXXXX.',
  email: v => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && 'Enter a valid email address.',
  business: v => v.trim().length < 2 && 'Enter your business name.',
  password: v => (v.length < 8 || !/[A-Za-z]/.test(v) || !/\d/.test(v)) && 'Use at least 8 characters with a letter and a number.'
};
function initSignup() {
  pwToggles(); const f = $('#f');
  f.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f));
    const errs = Object.fromEntries(Object.keys(rules).map(k => [k, rules[k](d[k] || '')]));
    errs.confirm = d.confirm !== d.password && 'Passwords do not match.'; errs.terms = !d.terms && 'Please accept the Terms and Conditions.';
    let bad = false; $$('.err', f).forEach(s => { s.textContent = errs[s.dataset.for] || ''; bad = bad || !!errs[s.dataset.for]; });
    if (bad) return toast('Please fix the highlighted fields.', 'err');
    const b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Creating account…';
    try { await api('/api/signup', 'POST', d); toast('Account created. Please log in.'); setTimeout(() => location.href = 'login.html', 900); }
    catch (x) { toast(x.message, 'err'); b.disabled = false; b.textContent = 'Create Account'; }
  };
}
function initLogin() {
  pwToggles(); const f = $('#f');
  $('#forgot').onclick = e => { e.preventDefault(); toast('Password reset by email is not set up yet. Please contact support.', 'info'); };
  f.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f));
    if (!d.email.trim() || !d.password) return toast('Enter your email and password.', 'err');
    const b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Logging in…';
    try { await api('/api/login', 'POST', { ...d, remember: !!d.remember }); location.href = 'home.html'; }
    catch (x) { toast(x.message, 'err'); b.disabled = false; b.textContent = 'Log in'; }
  };
}

// ---------- Home ----------
async function initHome() {
  const [me, s, pr, sl] = await Promise.all([shell(), api('/api/stats'), api('/api/products'), api('/api/sales')]);
  $('#uname').textContent = me.name; $('#bname').textContent = me.business;
  $('#cards').innerHTML = statCards([['📦', 'Total Products', s.products], ['🛒', 'Total Sales', s.units + ' units'], ['💵', 'Total Revenue', money(s.revenue)], ['⚠️', 'Low Stock Products', s.low, s.low ? 'warn' : '']]);
  $('#recent').innerHTML = sl.length ? sl.slice(0, 5).map(x => `<div class="li"><span>${esc(x.product_name)} × ${x.quantity}<small>${fdate(x.created_at)}</small></span><b>${money(x.total)}</b></div>`).join('') : empty('🧾', 'No sales yet', 'Your recent sales will show up here.', 'sales.html?new=1', 'Record a sale');
  const order = [...pr].sort((a, b) => (a.quantity <= a.low_stock ? 0 : 1) - (b.quantity <= b.low_stock ? 0 : 1)).slice(0, 5);
  $('#inv').innerHTML = pr.length ? order.map(p => `<div class="li"><span>${esc(p.name)}<small>${p.quantity} in stock</small></span>${badge(status(p))}</div>`).join('') : empty('📦', 'No products yet', 'Add your first product to start tracking stock.', 'inventory.html?add=1', 'Add a product');
  const u = [...pr.filter(p => p.quantity <= p.low_stock).map(p => `${esc(p.name)} ${p.quantity <= 0 ? 'is out of stock' : 'is running low (' + p.quantity + ' left)'}.`), ...sl.slice(0, 3).map(x => `Sold ${x.quantity} × ${esc(x.product_name)} for ${money(x.total)} on ${fdate(x.created_at)}.`)];
  $('#upd').innerHTML = u.length ? u.slice(0, 6).map(t => `<li>${t}</li>`).join('') : '<li>Nothing new yet. Add products and record sales to see updates here.</li>';
  dayChart('chart', sl, lastDays(7));
}

// ---------- Inventory ----------
let P = [];
async function initInventory() {
  await shell(); const dlg = $('#pm'), pf = $('#pf');
  const open = p => { pf.reset(); $('#pt').textContent = p ? 'Edit product' : 'Add product'; pf.id.value = p?.id || ''; if (p) for (const k of ['name', 'category', 'code', 'quantity', 'purchase_price', 'selling_price', 'low_stock']) pf[k].value = p[k]; dlg.showModal(); };
  const load = async () => { P = await api('/api/products'); const cats = [...new Set(P.map(p => p.category))].sort(), cur = $('#cat').value;
    $('#cat').innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join(''); $('#cats').innerHTML = cats.map(c => `<option value="${esc(c)}">`).join(''); render(); };
  const render = () => {
    const q = $('#q').value.toLowerCase().trim(), c = $('#cat').value, s = $('#st').value;
    const L = P.filter(p => (!q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)) && (!c || p.category === c) && (!s || status(p)[0] === s));
    $('#rows').innerHTML = L.map(p => { const k = status(p); return `<tr class="${k[0] !== 'ok' ? 'row-' + k[0] : ''}"><td>${esc(p.code)}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td><div class="qty"><button data-a="dec" data-id="${p.id}" aria-label="Decrease quantity">−</button>${p.quantity}<button data-a="inc" data-id="${p.id}" aria-label="Increase quantity">+</button></div></td><td>${money(p.purchase_price)}</td><td>${money(p.selling_price)}</td><td>${badge(k)}</td><td><button class="btn sm grey" data-a="edit" data-id="${p.id}">Edit</button> <button class="btn sm red" data-a="del" data-id="${p.id}">Delete</button></td></tr>`; }).join('');
    $('#empty').innerHTML = !P.length ? empty('📦', 'No products yet', 'Add your first product to start tracking stock.') : !L.length ? empty('🔍', 'No matching products', 'Try a different search or clear the filters.') : '';
  };
  try { await load(); } catch (x) { toast(x.message, 'err'); }
  ['q', 'cat', 'st'].forEach(i => $('#' + i).oninput = render);
  $('#add').onclick = () => open(); $('#cancel').onclick = () => dlg.close();
  if (new URLSearchParams(location.search).get('add')) open();
  pf.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(pf)), b = $('button[type=submit]', pf); b.disabled = true;
    try { d.id ? await api('/api/products/' + d.id, 'PUT', d) : await api('/api/products', 'POST', d); dlg.close(); toast(d.id ? 'Product updated.' : 'Product added.'); await load(); }
    catch (x) { toast(x.message, 'err'); } finally { b.disabled = false; }
  };
  $('#rows').onclick = async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.dataset.id, p = P.find(x => x.id == id);
    try {
      if (b.dataset.a === 'edit') open(p);
      else if (b.dataset.a === 'del') { if (confirm(`Delete "${p.name}"? This cannot be undone.`)) { await api('/api/products/' + id, 'DELETE'); toast('Product deleted.'); await load(); } }
      else { await api(`/api/products/${id}/quantity`, 'PATCH', { delta: b.dataset.a === 'inc' ? 1 : -1 }); await load(); }
    } catch (x) { toast(x.message, 'err'); }
  };
}

// ---------- Sales ----------
async function initSales() {
  await shell(); let PR = [];
  const renderForm = () => {
    const stock = PR.filter(p => p.quantity > 0);
    $('#saleform').innerHTML = stock.length ? `<form id="sf"><label>Product<select name="product_id">${stock.map(p => `<option value="${p.id}">${esc(p.name)} (${p.quantity} left, ${money(p.selling_price)})</option>`).join('')}</select></label><label>Quantity sold<input name="quantity" type="number" min="1" step="1" value="1" required></label><p class="sub" style="margin:.8rem 0 0">Total: <b id="tot"></b></p><button class="btn full" type="submit">Save sale</button></form>` : empty('📦', PR.length ? 'Everything is out of stock' : 'Add a product first', 'You need products in stock before you can record a sale.', 'inventory.html?add=1', 'Go to inventory');
    const f = $('#sf'); if (!f) return;
    const calc = () => { const p = PR.find(x => x.id == f.product_id.value); f.quantity.max = p.quantity; $('#tot').textContent = money((+f.quantity.value || 0) * p.selling_price); };
    f.oninput = calc; calc();
    f.onsubmit = async e => { e.preventDefault(); const b = $('button', f); b.disabled = true;
      try { await api('/api/sales', 'POST', { product_id: f.product_id.value, quantity: f.quantity.value }); toast('Sale recorded. Stock updated.'); await refresh(); } catch (x) { toast(x.message, 'err'); b.disabled = false; } };
  };
  const loadSales = async () => {
    const f = $('#from').value, t = $('#to').value, qs = new URLSearchParams(); if (f) qs.set('from', f); if (t) qs.set('to', t);
    const L = await api('/api/sales?' + qs), rev = L.reduce((a, x) => a + x.total, 0), units = L.reduce((a, x) => a + x.quantity, 0);
    $('#cards').innerHTML = statCards([['🛒', 'Total Sales', units + ' units'], ['💵', 'Total Revenue', money(rev)], ['🧾', 'Transactions', L.length], ['📈', 'Average Sales Value', money(L.length ? rev / L.length : 0)]]);
    $('#rows').innerHTML = L.map(x => `<tr><td>${fdate(x.created_at)}</td><td>${esc(x.product_name)}</td><td>${x.quantity}</td><td>${money(x.unit_price)}</td><td><b>${money(x.total)}</b></td></tr>`).join('');
    $('#empty').innerHTML = L.length ? '' : empty('🧾', f || t ? 'No sales in this period' : 'No sales yet', f || t ? 'Try different dates.' : 'Sales you record will appear here.');
    dayChart('chart', L, f && t && f <= t ? rangeDays(f, t) : lastDays(14));
  };
  const refresh = async () => { PR = await api('/api/products'); renderForm(); await loadSales(); };
  try { await refresh(); } catch (x) { toast(x.message, 'err'); }
  $('#from').onchange = $('#to').onchange = () => loadSales().catch(x => toast(x.message, 'err'));
  $('#clear').onclick = () => { $('#from').value = $('#to').value = ''; loadSales(); };
  if (new URLSearchParams(location.search).get('new')) $('#sf')?.product_id.focus();
}

// ---------- News ----------
async function initNews() {
  await shell(); let data;
  try { data = await api('/api/news'); } catch (x) { return $('#grid').innerHTML = empty('📰', 'News is unavailable', x.message); }
  if (data.sample) $('#notice').textContent = 'These are sample articles, not live news. Connect a news service in server.js (getNews) to show real stories.'; else $('#notice').remove();
  const names = [...new Set(data.articles.map(a => a.category))], cats = ['All', ...names]; let cur = 'All';
  const idx = c => names.indexOf(c) % 6, ico = ['🚀', '💡', '💹', '🤖', '🛠️', '🌐'];
  const draw = () => {
    $('#tabs').innerHTML = cats.map(c => `<button class="${c === cur ? 'on' : ''}">${esc(c)}</button>`).join('');
    $('#grid').innerHTML = data.articles.filter(a => cur === 'All' || a.category === cur).map(a => `<article class="card news"><div class="img c${idx(a.category)}">${ico[idx(a.category)]}</div><div class="b"><small>${esc(a.category)} • ${fdate(a.date)}</small><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p><a class="more" href="${a.url === '#' ? '#' : esc(a.url)}" ${a.url === '#' ? 'data-sample="1"' : 'target="_blank" rel="noopener"'}>Read more</a></div></article>`).join('');
  };
  $('#tabs').onclick = e => { if (e.target.tagName === 'BUTTON') { cur = e.target.textContent; draw(); } };
  $('#grid').onclick = e => { if (e.target.dataset.sample) { e.preventDefault(); toast('This is a sample article. Connect a news service to read real stories.', 'info'); } };
  draw();
}

// ---------- Start ----------
const init = { welcome: publicShell, features: publicShell, signup: () => { publicShell(); initSignup(); }, login: () => { publicShell(); initLogin(); }, home: initHome, inventory: initInventory, sales: initSales, news: initNews };
init[page]?.();
