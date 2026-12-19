(() => {
  if (window.__bunekoBot) return; window.__bunekoBot = true;

  // ---------- Styles ----------
  const css = `
  .bb-btn{position:fixed;z-index:9998;right:20px;top:16px;width:64px;height:64px;border-radius:50%;border:3px solid #fff;background:#ff9f80;color:#fff;cursor:pointer;box-shadow:0 8px 24px rgba(11,31,58,.25);display:grid;place-items:center;padding:0;animation:bbfloat 3.2s ease-in-out infinite}
  .bb-btn:hover{background:#ff8f6b;animation-play-state:paused}
  .bb-btn svg{width:44px;height:44px}
  .bb-head svg{width:36px;height:36px}
  .bb-stk{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);background:#0b1f3a;color:#fff;font:700 8px "Plus Jakarta Sans",system-ui,sans-serif;letter-spacing:1.2px;line-height:1;padding:3px 6px;border-radius:2px;border:1px solid #fff;box-shadow:0 1px 3px rgba(11,31,58,.3)}
  @keyframes bbfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
  .bb-btn .eye{transform-box:fill-box;transform-origin:center;animation:bbblink 4.5s infinite}
  @keyframes bbblink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
  .bb-btn .mouth{transform-box:fill-box;transform-origin:center;animation:bbtalk 4.5s infinite}
  @keyframes bbtalk{0%,60%,100%{transform:scale(1)}68%{transform:scale(1.25,.7)}76%{transform:scale(.8,1.25)}84%{transform:scale(1.2,.8)}92%{transform:scale(1)}}
  .bb-btn::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:2px solid #ff9f80;animation:bbpulse 2.4s ease-out infinite;pointer-events:none}
  @keyframes bbpulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.5);opacity:0}}
  .bb-hi{position:fixed;z-index:9997;right:96px;top:24px;background:#fff;color:#0b1f3a;padding:10px 14px;border-radius:14px;font:600 13px "Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 8px 24px rgba(11,31,58,.2);opacity:0;transform:translateX(8px);transition:.3s;pointer-events:none}
  .bb-hi.bb-show{opacity:1;transform:none}
  .bb-hi::after{content:"";position:absolute;right:-6px;top:14px;width:12px;height:12px;background:#fff;transform:rotate(45deg)}
  @media (prefers-reduced-motion:reduce){.bb-btn,.bb-btn::after,.bb-btn .eye,.bb-btn .mouth{animation:none}}
  .bb-panel{position:fixed;z-index:9999;right:20px;top:100px;width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 124px));background:#fff;border-radius:18px;box-shadow:0 16px 48px rgba(11,31,58,.28);display:none;flex-direction:column;overflow:hidden;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#0b1f3a}
  .bb-open .bb-panel{display:flex}
  .bb-head{background:#0b1f3a;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px}
  .bb-head b{font-size:16px}.bb-head small{display:block;opacity:.75;font-size:12px}
  .bb-head button{margin-left:auto;background:none;border:0;color:#fff;font-size:22px;cursor:pointer}
  .bb-log{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#f4f8f6}
  .bb-m{max-width:86%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.5;word-wrap:break-word}
  .bb-m.bot{background:#fff;border:1px solid #dfe8e3;align-self:flex-start;border-bottom-left-radius:4px}
  .bb-m.me{background:#16c172;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
  .bb-m ol,.bb-m ul{margin:6px 0 0;padding-left:18px}
  .bb-go{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .bb-go button,.bb-chips button{border:1px solid #16c172;background:#fff;color:#0f7a4a;border-radius:99px;padding:6px 12px;font:600 13px inherit;cursor:pointer}
  .bb-go button.main{background:#16c172;color:#fff}
  .bb-chips{display:flex;gap:6px;padding:8px 12px;overflow-x:auto;background:#fff;border-top:1px solid #e6eee9}
  .bb-chips button{white-space:nowrap}
  .bb-form{display:flex;gap:8px;padding:10px 12px;background:#fff;border-top:1px solid #e6eee9}
  .bb-form input{flex:1;min-width:0;border:1px solid #d5e0da;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px}
  .bb-form button{border:0;background:#16c172;color:#fff;border-radius:12px;padding:0 16px;font-weight:700;cursor:pointer}
  .bb-btn:focus-visible,.bb-panel button:focus-visible,.bb-form input:focus-visible{outline:3px solid #0b1f3a;outline-offset:2px}
  `;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));

  // ---------- Helpers ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => 'Rs ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const getJSON = async u => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error('x'); return r.json(); };
  const NOLIVE = "I couldn't load your live numbers. Make sure you are logged in and the site is opened at <b>http://localhost:3000</b> with the server running.";
  const lowOf = p => p.quantity <= (p.low_stock ?? 5);
  const findLink = re => [...document.querySelectorAll('a')].find(a => re.test((a.textContent || '') + ' ' + (a.getAttribute('href') || '')));
  const logout = () => { const b = [...document.querySelectorAll('button,a')].find(x => /log\s?out/i.test(x.textContent) && x.textContent.trim().length < 14); b ? b.click() : (location.href = 'login.html'); };

  // ---------- Knowledge ----------
  const GO = {
    add: ['Add a product', 'inventory.html?add=1'], inv: ['Open inventory', 'inventory.html'],
    sale: ['Record a sale', 'sales.html?new=1'], sales: ['Open sales', 'sales.html'],
    news: ['Business news', 'news.html'], home: ['Go to home', 'home.html']
  };
  const INTENTS = [
    { re: /^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/i, a: () => ({ t: 'Hello! I am the Buneko administrator assistant. I can show you around and answer questions about your products and sales. What would you like to do?', go: [GO.add, GO.sale] }) },
    { re: /thank/i, a: () => ({ t: "You're welcome! Ask me anything else about Buneko." }) },
    { re: /\b(bye|goodbye)\b/i, a: () => ({ t: 'Goodbye! I am here whenever you need me.' }) },
    { re: /help|what can you do|menu|options|how (do|can) i use/i, a: () => ({ t: 'I can help with:<ul><li>Adding, editing and deleting products</li><li>Recording sales</li><li>Low stock, revenue and product counts</li><li>Business news and navigating the site</li></ul>Try one of the shortcuts below, or type a question.', go: [GO.add, GO.sale, GO.news] }) },
    { re: /how many products|number of products|total products|products do i have|my products/i, live: async () => { const p = await getJSON('/api/products'); return { t: p.length ? `You have <b>${p.length}</b> product${p.length === 1 ? '' : 's'} in your inventory.` : 'You have no products yet. Add your first one to start tracking stock.', go: [p.length ? GO.inv : GO.add] }; } },
    { re: /low.*stock|out of stock|running (low|out)|restock|need to (buy|order)/i, live: async () => { const p = (await getJSON('/api/products')).filter(lowOf); return p.length ? { t: 'These need attention:<ul>' + p.map(x => `<li>${esc(x.name)}: ${x.quantity <= 0 ? '<b>out of stock</b>' : x.quantity + ' left'}</li>`).join('') + '</ul>', go: [GO.inv] } : { t: 'Good news: nothing is low or out of stock right now.' }; } },
    { re: /today/i, live: async () => { const d = new Date().toDateString(), s = (await getJSON('/api/sales')).filter(x => new Date(x.created_at).toDateString() === d); return { t: s.length ? `Today you recorded <b>${s.length}</b> sale${s.length === 1 ? '' : 's'} worth <b>${money(s.reduce((a, x) => a + x.total, 0))}</b>.` : 'No sales recorded today yet.', go: [GO.sale] }; } },
    { re: /revenue|total sales|how much (did i|have i) (sell|sold|earn|made)|earnings|income/i, live: async () => { const s = await getJSON('/api/sales'); return { t: s.length ? `You have recorded <b>${s.length}</b> sale${s.length === 1 ? '' : 's'} with total revenue of <b>${money(s.reduce((a, x) => a + x.total, 0))}</b>.` : 'No sales recorded yet, so revenue is Rs 0.', go: [GO.sales] }; } },
    { re: /(add|create|new|insert).*(product|item)|add stock/i, a: () => ({ t: 'To add a product:<ol><li>Open <b>Inventory</b></li><li>Click <b>Add product</b></li><li>Fill in the name, quantity and prices</li><li>Click save</li></ol>', go: [GO.add] }) },
    { re: /(edit|change|update|delete|remove).*(product|item|price|quantity)|change (price|quantity)/i, a: () => ({ t: 'Open <b>Inventory</b>. Each row has <b>Edit</b> and <b>Delete</b> buttons, and the <b>+</b> and <b>−</b> buttons change the quantity quickly.', go: [GO.inv] }) },
    { re: /(record|add|make|new|save|enter).*sale|how.*sell|i sold/i, a: () => ({ t: 'To record a sale:<ol><li>Open <b>Sales</b></li><li>Choose the product and quantity</li><li>Click <b>Save sale</b></li></ol>Your stock updates automatically.', go: [GO.sale] }) },
    { re: /sales (history|report|record|list)|filter.*(date|sales)|past sales/i, a: () => ({ t: 'The <b>Sales</b> page lists every sale. Use the date filters to view a period.', go: [GO.sales] }) },
    { re: /chart|graph|performance/i, a: () => ({ t: 'The chart on the home page shows your revenue for the last 7 days. The <b>Sales</b> page has a longer chart with date filters.', go: [GO.sales] }) },
    { re: /inventory|stock/i, a: () => ({ t: 'The <b>Inventory</b> page lists your products, quantities and stock status. You can search, filter, add, edit and delete there.', go: [GO.inv, GO.add] }) },
    { re: /news|article|economy|business update/i, a: () => ({ t: 'The <b>Business News</b> page has articles for entrepreneurs, with category tabs.', go: [GO.news] }) },
    { re: /marketplace|market place|online store|sell online/i, a: () => { const l = findLink(/market/i); return { t: l ? 'Open <b>Marketplaces</b> from the left menu.' : 'Look for <b>Marketplaces</b> in the left menu.', go: l ? [['Open Marketplaces', l.getAttribute('href')]] : [] }; } },
    { re: /log ?out|sign ?out/i, a: () => ({ t: 'Click below to log out.', go: [['Log out', logout]] }) },
    { re: /password|forgot|reset/i, a: () => ({ t: 'Password reset by email is not set up yet. If you are locked out, please contact support.' }) },
    { re: /account|profile|my details|my name|business name/i, a: () => ({ t: 'Your name and business appear at the bottom of the left menu.', go: [GO.home] }) },
    { re: /contact|support|human|phone number/i, a: () => ({ t: 'Support contact details have not been added to this assistant yet. Please ask the Buneko team for them.' }) },
    { re: /home|dashboard/i, a: () => ({ t: 'The home page shows your products, stock alerts, sales and revenue at a glance.', go: [GO.home] }) }
  ];
  const CHIPS = ['Add a product', 'Record a sale', 'Low stock', "Today's sales", 'Business news', 'Help'];

  // ---------- Robot icon ----------
  const robot = k => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="h${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset="1" stop-color="#c3cbd3"/></linearGradient><radialGradient id="v${k}" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#1f4a7d"/><stop offset="1" stop-color="#081428"/></radialGradient></defs><rect x="5" y="40" width="10" height="28" rx="4" fill="#16323f"/><rect x="5" y="46" width="4" height="16" rx="2" fill="#35c5c8"/><rect x="85" y="40" width="10" height="28" rx="4" fill="#16323f"/><rect x="91" y="46" width="4" height="16" rx="2" fill="#35c5c8"/><rect x="43" y="14" width="14" height="5" rx="2.5" fill="#5fd0d2"/><ellipse cx="50" cy="52" rx="38" ry="34" fill="url(#h${k})"/><ellipse cx="50" cy="54" rx="31" ry="25" fill="url(#v${k})"/><ellipse class="eye" cx="38" cy="49" rx="7" ry="8.5" fill="#3fdcf7"/><ellipse class="eye" cx="62" cy="49" rx="7" ry="8.5" fill="#3fdcf7"/><ellipse class="mouth" cx="50" cy="66" rx="3.8" ry="6.5" fill="#3fdcf7"/><ellipse cx="40" cy="38" rx="14" ry="4" fill="#fff" opacity=".12"/></svg>`;

  // ---------- UI ----------
  const root = document.createElement('div');
  root.innerHTML = `<button class="bb-btn" aria-label="Open chat assistant (administrator)" aria-expanded="false">${robot('a')}<span class="bb-stk">ADMIN</span></button>
  <section class="bb-panel" role="dialog" aria-label="Buneko assistant">
    <div class="bb-head">${robot('b')}<div><b>Buneko Assistant</b><small>Administrator · ask me about your website</small></div><button aria-label="Close chat">×</button></div>
    <div class="bb-log" aria-live="polite"></div>
    <div class="bb-chips"></div>
    <form class="bb-form"><input type="text" placeholder="Type your question…" aria-label="Your message" autocomplete="off"><button type="submit">Send</button></form>
  </section>`;
  document.body.appendChild(root);
  const hi = document.createElement('div'); hi.className = 'bb-hi'; hi.textContent = 'Hi! Need help? Ask me anything.'; root.appendChild(hi);
  try { if (!sessionStorage.getItem('bbhi')) { sessionStorage.setItem('bbhi', '1'); setTimeout(() => { if (!root.classList.contains('bb-open')) { hi.classList.add('bb-show'); setTimeout(() => hi.classList.remove('bb-show'), 7000); } }, 1200); } } catch {}
  const $ = s => root.querySelector(s), log = $('.bb-log'), input = $('.bb-form input'), toggleBtn = $('.bb-btn');

  const add = (html, who, go) => {
    const m = document.createElement('div'); m.className = 'bb-m ' + who;
    if (who === 'me') m.textContent = html; else m.innerHTML = html;
    if (go && go.length) {
      const g = document.createElement('div'); g.className = 'bb-go';
      go.forEach(([label, to], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (i === 0) b.className = 'main'; b.onclick = () => typeof to === 'function' ? to() : (location.href = to); g.appendChild(b); });
      m.appendChild(g);
    }
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  };
  const setOpen = o => { root.classList.toggle('bb-open', o); hi.classList.remove('bb-show'); toggleBtn.setAttribute('aria-expanded', o); if (o) input.focus(); };
  toggleBtn.onclick = () => setOpen(!root.classList.contains('bb-open'));
  $('.bb-head button').onclick = () => setOpen(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  $('.bb-chips').innerHTML = CHIPS.map(c => `<button type="button">${esc(c)}</button>`).join('');
  $('.bb-chips').onclick = e => { if (e.target.tagName === 'BUTTON') ask(e.target.textContent); };

  async function reply(q) {
    const i = INTENTS.find(x => x.re.test(q));
    try {
      if (i) return i.live ? await i.live() : i.a();
      const prods = await getJSON('/api/products'), p = prods.find(x => x.name.length > 2 && q.toLowerCase().includes(x.name.toLowerCase()));
      if (p) return { t: `<b>${esc(p.name)}</b>: ${p.quantity} in stock, selling price ${money(p.selling_price)}${lowOf(p) ? '. <b>Stock is low.</b>' : '.'}`, go: [GO.inv] };
    } catch { return { t: NOLIVE }; }
    return { t: "I'm not sure about that yet. I can help with products, sales, stock, revenue and news. Try one of the shortcuts below.", go: [GO.add, GO.sale, GO.news] };
  }
  async function ask(q) {
    q = q.trim(); if (!q) return;
    add(q, 'me'); input.value = '';
    const t = add('…', 'bot'); const r = await reply(q);
    await new Promise(s => setTimeout(s, 300)); t.remove(); add(r.t, 'bot', r.go);
  }
  $('.bb-form').onsubmit = e => { e.preventDefault(); ask(input.value); };

  add('Hi! I am the Buneko administrator assistant. I can answer questions about your products, stock and sales, and take you to any page. What do you need?', 'bot', [GO.add, GO.sale]);
})();