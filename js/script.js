/* Buneko: shared script. Data is kept in this browser (localStorage). */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const page=document.body.dataset.page;
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rs=n=>"Rs "+Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ymd(new Date());
const fmtDate=s=>new Date(s+"T00:00:00").toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"});

/* ---------- storage ---------- */
const K={users:"buneko_users",session:"buneko_session",data:"buneko_data_"};
const read=(k,d,store=localStorage)=>{try{const v=store.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
const write=(k,v,store=localStorage)=>{try{store.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const users=()=>read(K.users,[]);
function session(){
  const id=read(K.session,null,sessionStorage)||read(K.session,null);
  return id?users().find(u=>u.id===id)||null:null;
}
function login(u,remember){
  try{sessionStorage.removeItem(K.session);localStorage.removeItem(K.session)}catch(e){}
  write(K.session,u.id,remember?localStorage:sessionStorage);
}
function logout(){try{sessionStorage.removeItem(K.session);localStorage.removeItem(K.session)}catch(e){} location.href="login.html"}
async function hash(email,pw){
  const text="buneko:"+email.toLowerCase()+":"+pw;
  try{
    const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b=>pad(b.toString(16))).join("");
  }catch(e){return "x"+btoa(unescape(encodeURIComponent(text)))}
}

/* ---------- route guard ---------- */
const user=session();
const AUTH=["login","signup"];
const PUBLIC=["welcome","features","login","signup"];
if(!PUBLIC.includes(page)&&!user){location.replace("login.html");return}
if((AUTH.includes(page)||page==="welcome")&&user){location.replace("home.html");return}

/* ---------- user data ---------- */
const db=()=>{const d=read(K.data+user.id,{});return{products:d.products||[],sales:d.sales||[],updates:d.updates||[]}};
const save=d=>write(K.data+user.id,d);
const note=(d,t)=>{d.updates.unshift({t,at:Date.now()});d.updates=d.updates.slice(0,15)};
const status=p=>p.quantity<=0?"out":p.quantity<=p.low_stock?"low":"ok";
const STAT={ok:["In stock","ok"],low:["Low stock","low"],out:["Out of stock","out"]};
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);if(m<1)return"Just now";if(m<60)return m+" min ago";const h=Math.round(m/60);if(h<24)return h+" hr ago";const d=Math.round(h/24);return d+(d===1?" day ago":" days ago")};

/* ---------- sidebar (all signed-in pages) ---------- */
function sidebar(){
  const el=$("#side");if(!el||!user)return;
  const links=[["home","Home","🏠"],["inventory","Inventory","📦"],["sales","Sales","💰"],["news","Business News","📰"],["features","Features","✨"]];
  el.innerHTML=`<div class="sbar"><a class="logo" href="home.html"><i>B</i>Buneko</a><button class="ib" id="menu" aria-label="Open menu" aria-expanded="false">☰</button></div>
  <nav aria-label="Main">${links.map(l=>`<a href="${l[0]}.html"${l[0]===page?' aria-current="page"':""}><span aria-hidden="true">${l[2]}</span>${l[1]}</a>`).join("")}</nav>
  <div class="me"><b>${esc(user.name)}</b><span>${esc(user.business)}</span><button class="btn sm" id="logout">Log out</button></div>`;
  $("#menu").onclick=e=>{const o=el.classList.toggle("open");e.currentTarget.setAttribute("aria-expanded",o)};
  $("#logout").onclick=logout;
}
sidebar();

/* ---------- password show/hide ---------- */
$$(".pw-toggle").forEach(b=>b.onclick=()=>{const i=b.previousElementSibling;const show=i.type==="password";i.type=show?"text":"password";b.textContent=show?"Hide":"Show"});

/* ---------- charts ---------- */
function lastDays(n){const out=[];for(let i=n-1;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);out.push(ymd(d))}return out}
function draw(labels,values,type){
  const c=$("#chart");if(!c)return;
  if(!window.Chart){c.replaceWith(Object.assign(document.createElement("p"),{className:"empty",textContent:"Chart could not load. Check your internet connection."}));return}
  new Chart(c,{type:type||"bar",data:{labels,datasets:[{label:"Revenue (Rs)",data:values,backgroundColor:"#16c172",borderColor:"#0a8a4e",borderRadius:6}]},
    options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0}},x:{grid:{display:false}}}}});
}
const stat=(l,v,s,cls)=>`<div class="card stat ${cls||""}"><span>${l}</span><b>${v}</b><small>${s||"&nbsp;"}</small></div>`;

/* ---------- pages ---------- */
const P={};

/* welcome: Continue goes to features (link in HTML) */
P.welcome=()=>{};

/* features slides */
P.features=()=>{
  const slides=$$(".slide"),dots=$("#dots"),next=$("#next"),skip=$("#skip");
  const dest=user?"home.html":"signup.html", skipTo=user?"home.html":"login.html";
  let i=0;
  dots.innerHTML=slides.map((s,n)=>`<button aria-label="Go to feature ${n+1}"></button>`).join("");
  const bs=$$("button",dots);
  function show(n){
    i=n;
    slides.forEach((s,k)=>s.hidden=k!==n);
    bs.forEach((b,k)=>b.setAttribute("aria-current",k===n));
    $$(".count").forEach((c,k)=>c.textContent="Feature "+(k+1)+" of "+slides.length);
    next.textContent=n===slides.length-1?(user?"Go to home":"Create account"):"Next";
  }
  bs.forEach((b,k)=>b.onclick=()=>show(k));
  next.onclick=()=>{i<slides.length-1?show(i+1):location.href=dest};
  skip.onclick=()=>location.href=skipTo;
  document.addEventListener("keydown",e=>{if(e.key==="ArrowRight")next.click();if(e.key==="ArrowLeft"&&i>0)show(i-1)});
  show(0);
};

/* signup */
P.signup=()=>{
  const f=$("#f");
  const setErr=(n,m)=>{const e=$(`[data-for="${n}"]`,f);if(e)e.textContent=m||"";const i=f.elements[n];if(i&&i.type!=="checkbox")i.classList.toggle("bad",!!m)};
  f.onsubmit=async e=>{
    e.preventDefault();
    const v=n=>f.elements[n].value.trim();
    const email=v("email").toLowerCase(),pw=f.elements.password.value;
    const errs={};
    if(v("name").length<2)errs.name="Enter your full name.";
    if(!/^\+?[0-9\s-]{7,15}$/.test(v("phone")))errs.phone="Enter a valid phone number.";
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))errs.email="Enter a valid email address.";
    else if(users().some(u=>u.email===email))errs.email="An account with this email already exists. Log in instead.";
    if(!v("business"))errs.business="Enter your business name.";
    if(pw.length<8)errs.password="Use at least 8 characters.";
    if(f.elements.confirm.value!==pw)errs.confirm="Passwords do not match.";
    if(!f.elements.terms.checked)errs.terms="Accept the Terms and Conditions to continue.";
    ["name","phone","email","business","password","confirm","terms"].forEach(n=>setErr(n,errs[n]));
    if(Object.keys(errs).length){const first=f.elements[Object.keys(errs)[0]];first&&first.focus();return}
    const u={id:"u"+Date.now(),name:v("name"),phone:v("phone"),email,business:v("business"),hash:await hash(email,pw)};
    const list=users();list.push(u);
    if(!write(K.users,list)){setErr("terms","Could not save your account. Allow site storage in your browser and try again.");return}
    const d={products:[],sales:[],updates:[{t:"Created your Buneko account for "+u.business,at:Date.now()}]};
    login(u,true);
    write(K.data+u.id,d);
    location.href="home.html";
  };
};

/* login */
P.login=()=>{
  const f=$("#f"),msg=$("#msg");
  const show=(t,c)=>{msg.textContent=t;msg.className="msg "+c;msg.hidden=!t};
  f.onsubmit=async e=>{
    e.preventDefault();
    const email=f.elements.email.value.trim().toLowerCase(),pw=f.elements.password.value;
    if(!email||!pw){show("Enter your email address and password.","bad");return}
    const u=users().find(x=>x.email===email);
    if(!u||u.hash!==await hash(email,pw)){show("Email or password is incorrect. If you are new, create an account.","bad");return}
    login(u,f.elements.remember.checked);
    location.href="home.html";
  };
  $("#forgot").onclick=e=>{e.preventDefault();show("Password reset by email is not available yet. Create a new account if you cannot sign in.","ok")};
};

/* home */
P.home=()=>{
  $("#uname").textContent=user.name;$("#bname").textContent=user.business;
  const d=db(),t=today();
  const todays=d.sales.filter(s=>s.date===t);
  const low=d.products.filter(p=>status(p)!=="ok");
  const rev=d.sales.reduce((a,s)=>a+s.qty*s.price,0);
  $("#cards").innerHTML=stat("Products",d.products.length,"in your inventory")+stat("Low or out of stock",low.length,low.length?"needs restocking":"all stocked",low.length?"warn":"")+
    stat("Today's sales",rs(todays.reduce((a,s)=>a+s.qty*s.price,0)),todays.length+" transaction"+(todays.length===1?"":"s"))+stat("Total revenue",rs(rev),d.sales.length+" sales recorded");
  const days=lastDays(7);
  draw(days.map(x=>new Date(x+"T00:00:00").toLocaleDateString("en-US",{weekday:"short"})),days.map(x=>d.sales.filter(s=>s.date===x).reduce((a,s)=>a+s.qty*s.price,0)));
  const rec=[...d.sales].sort((a,b)=>b.ts-a.ts).slice(0,5);
  $("#recent").innerHTML=rec.length?`<div class="list">${rec.map(s=>`<div class="li"><div>${esc(s.name)}<small>${s.qty} × ${rs(s.price)} · ${fmtDate(s.date)}</small></div><b>${rs(s.qty*s.price)}</b></div>`).join("")}</div>`
    :`<div class="empty">No sales yet.<br><a class="btn sm" href="sales.html?new=1">Record your first sale</a></div>`;
  const cnt={ok:0,low:0,out:0};d.products.forEach(p=>cnt[status(p)]++);
  $("#inv").innerHTML=d.products.length?`<div class="list"><div class="li"><span>In stock</span><span class="pill ok">${cnt.ok}</span></div><div class="li"><span>Low stock</span><span class="pill low">${cnt.low}</span></div><div class="li"><span>Out of stock</span><span class="pill out">${cnt.out}</span></div></div>
    ${low.length?`<p class="muted" style="margin-top:12px">Restock soon: ${low.slice(0,4).map(p=>esc(p.name)).join(", ")}</p>`:""}`
    :`<div class="empty">No products yet.<br><a class="btn sm" href="inventory.html?add=1">Add your first product</a></div>`;
  $("#upd").innerHTML=d.updates.length?d.updates.slice(0,8).map(u=>`<li><span>${esc(u.t)}</span><time>${ago(u.at)}</time></li>`).join(""):`<li class="muted">Updates appear here as you add products and record sales.</li>`;
};

/* inventory */
P.inventory=()=>{
  const dlg=$("#pm"),f=$("#pf");
  const nextCode=d=>"P"+pad(String(Math.max(0,...d.products.map(p=>parseInt(String(p.code).replace(/\D/g,""))||0))+1).padStart(3,"0"));
  function cats(){
    const d=db(),c=[...new Set(d.products.map(p=>p.category))].sort();
    const cur=$("#cat").value;
    $("#cat").innerHTML='<option value="">All categories</option>'+c.map(x=>`<option>${esc(x)}</option>`).join("");$("#cat").value=c.includes(cur)?cur:"";
    $("#cats").innerHTML=c.map(x=>`<option value="${esc(x)}">`).join("");
  }
  function render(){
    const d=db(),q=$("#q").value.trim().toLowerCase(),cat=$("#cat").value,st=$("#st").value;
    const list=d.products.filter(p=>(!q||(p.name+" "+p.code).toLowerCase().includes(q))&&(!cat||p.category===cat)&&(!st||status(p)===st));
    $("#rows").innerHTML=list.map(p=>{const s=STAT[status(p)];return`<tr><td>${esc(p.code)}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td>${p.quantity}</td><td>${rs(p.purchase_price)}</td><td>${rs(p.selling_price)}</td><td><span class="pill ${s[1]}">${s[0]}</span></td>
      <td><div class="acts"><button class="btn sm sec" data-e="${p.id}">Edit</button><button class="btn sm danger" data-d="${p.id}">Delete</button></div></td></tr>`}).join("");
    $("#empty").innerHTML=list.length?"":d.products.length?'<div class="empty">No products match your search or filters.</div>':'<div class="empty">You have not added any products yet.<br><button class="btn sm" id="addEmpty">Add your first product</button></div>';
    const ae=$("#addEmpty");if(ae)ae.onclick=()=>open();
  }
  function open(p){
    f.reset();$("#pt").textContent=p?"Edit product":"Add product";f.elements.id.value=p?p.id:"";
    if(p)["name","category","quantity","low_stock","purchase_price","selling_price"].forEach(k=>f.elements[k].value=p[k]);
    if(p)f.elements.code.value=p.code;
    cats();dlg.showModal();f.elements.name.focus();
  }
  $("#add").onclick=()=>open();
  $("#cancel").onclick=()=>dlg.close();
  $("#rows").onclick=e=>{
    const d=db(),b=e.target.closest("button");if(!b)return;
    if(b.dataset.e)open(d.products.find(p=>p.id===b.dataset.e));
    if(b.dataset.d){const p=d.products.find(x=>x.id===b.dataset.d);
      if(p&&confirm('Delete "'+p.name+'"? Past sales are kept.')){d.products=d.products.filter(x=>x.id!==p.id);note(d,"Deleted product "+p.name);save(d);cats();render()}}
  };
  f.onsubmit=e=>{
    e.preventDefault();
    const d=db(),g=n=>f.elements[n].value.trim(),id=g("id");
    const code=g("code")||nextCode(d);
    if(d.products.some(p=>p.code.toLowerCase()===code.toLowerCase()&&p.id!==id)){alert("Product ID "+code+" is already used. Choose another or leave it blank.");return}
    const rec={name:g("name"),category:g("category"),code,quantity:Math.max(0,parseInt(g("quantity"))||0),low_stock:Math.max(0,parseInt(g("low_stock"))||0),purchase_price:+g("purchase_price")||0,selling_price:+g("selling_price")||0};
    if(id){Object.assign(d.products.find(p=>p.id===id),rec);note(d,"Updated product "+rec.name)}
    else{d.products.push({id:"p"+Date.now(),...rec});note(d,"Added product "+rec.name)}
    save(d);dlg.close();cats();render();
  };
  ["q","cat","st"].forEach(i=>$("#"+i).addEventListener("input",render));
  cats();render();
  if(new URLSearchParams(location.search).get("add"))open();
};

/* sales */
P.sales=()=>{
  function form(){
    const d=db(),avail=d.products.filter(p=>p.quantity>0);
    if(!avail.length){$("#saleform").innerHTML=`<div class="empty">${d.products.length?"Every product is out of stock.":"Add a product before recording a sale."}<br><a class="btn sm" href="inventory.html${d.products.length?"":"?add=1"}">Go to inventory</a></div>`;return}
    $("#saleform").innerHTML=`<form id="sf"><label>Product<select name="pid">${avail.map(p=>`<option value="${p.id}">${esc(p.name)} (${p.quantity} left)</option>`).join("")}</select></label>
      <div class="two2"><label>Quantity<input name="qty" type="number" min="1" step="1" value="1" required></label><label>Unit price (Rs)<input name="price" type="number" min="0" step="0.01" required></label></div>
      <label>Date<input name="date" type="date" value="${today()}" max="${today()}" required></label>
      <p class="err" id="serr"></p><button class="btn full" type="submit">Record sale</button></form>`;
    const sf=$("#sf"),setPrice=()=>{const p=avail.find(x=>x.id===sf.elements.pid.value);sf.elements.price.value=p?p.selling_price:""};
    sf.elements.pid.onchange=setPrice;setPrice();
    sf.onsubmit=e=>{
      e.preventDefault();
      const d2=db(),p=d2.products.find(x=>x.id===sf.elements.pid.value),qty=parseInt(sf.elements.qty.value)||0;
      if(!p||qty<1){$("#serr").textContent="Enter a quantity of 1 or more.";return}
      if(qty>p.quantity){$("#serr").textContent="Only "+p.quantity+" of "+p.name+" in stock.";return}
      const price=+sf.elements.price.value||0;
      p.quantity-=qty;
      d2.sales.push({id:"s"+Date.now(),pid:p.id,name:p.name,qty,price,cost:p.purchase_price,date:sf.elements.date.value||today(),ts:Date.now()});
      note(d2,"Sold "+qty+" × "+p.name+" for "+rs(qty*price));
      save(d2);form();render();
    };
  }
  let chart;
  function render(){
    const d=db(),from=$("#from").value,to=$("#to").value;
    const list=d.sales.filter(s=>(!from||s.date>=from)&&(!to||s.date<=to)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
    const rev=list.reduce((a,s)=>a+s.qty*s.price,0),cost=list.reduce((a,s)=>a+s.qty*s.cost,0),units=list.reduce((a,s)=>a+s.qty,0);
    $("#cards").innerHTML=stat("Revenue",rs(rev),from||to?"in selected dates":"all time")+stat("Transactions",list.length,"sales recorded")+stat("Items sold",units,"units")+stat("Estimated profit",rs(rev-cost),"revenue minus purchase cost");
    $("#rows").innerHTML=list.map(s=>`<tr><td>${fmtDate(s.date)}</td><td><b>${esc(s.name)}</b></td><td>${s.qty}</td><td>${rs(s.price)}</td><td>${rs(s.qty*s.price)}</td></tr>`).join("");
    $("#empty").innerHTML=list.length?"":`<div class="empty">${d.sales.length?"No sales in these dates.":"No sales recorded yet."}</div>`;
    const by={};list.forEach(s=>by[s.date]=(by[s.date]||0)+s.qty*s.price);
    const keys=Object.keys(by).sort().slice(-14);
    if(chart)chart.destroy();
    const c=$("#chart");if(!c||!window.Chart)return;
    chart=new Chart(c,{type:"bar",data:{labels:keys.map(k=>new Date(k+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})),datasets:[{label:"Revenue (Rs)",data:keys.map(k=>by[k]),backgroundColor:"#16c172",borderRadius:6}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true},x:{grid:{display:false}}}}});
  }
  ["from","to"].forEach(i=>$("#"+i).addEventListener("input",render));
  $("#clear").onclick=()=>{$("#from").value="";$("#to").value="";render()};
  form();render();
  if(new URLSearchParams(location.search).get("new")){const s=$("#sf");if(s)s.elements.qty.focus()}
};

/* news */
P.news=()=>{
  const CATS=["All News","Economy","Business","Startups","Stock Market","Banking & Finance","Technology","Government Policies","Investment"];
  const PUB={"Kantipur":{url:"https://ekantipur.com",color:"#b3261e",ini:"K",blurb:"Nepal's largest-circulation daily, with a dedicated economy and business desk."},
    "The Kathmandu Post":{url:"https://kathmandupost.com",color:"#0b1f3a",ini:"KP",blurb:"English-language reporting on business, finance, and the wider economy."},
    "Hamro Patro":{url:"https://www.hamropatro.com",color:"#0a8a4e",ini:"HP",blurb:"Everyday news and updates, including market and rate information."}};
  const GRAD=["linear-gradient(135deg,#0a8a4e,#0b1f3a)","linear-gradient(135deg,#0b1f3a,#2a6f97)","linear-gradient(135deg,#16c172,#0b1f3a)","linear-gradient(135deg,#1b4332,#52796f)"];
  /* SAMPLE ONLY: placeholder stories. Links go to publisher homepages, not real articles. */
  const items=[
    ["Central bank signals cautious stance on lending rates","A sample story about how policy rate decisions could affect small business loans.","Banking & Finance","The Kathmandu Post","2026-12-17"],
    ["Young founders turn to agri-tech to reach hill farmers","A sample story on startups building tools for crop planning and direct sales.","Startups","Kantipur","2026-12-16"],
    ["Remittance inflows keep household spending steady","A sample story on how remittances shape consumer demand across provinces.","Economy","The Kathmandu Post","2026-12-15"],
    ["NEPSE trading volume rises as investors return","A sample market-wrap story about turnover and sector movement.","Stock Market","Hamro Patro","2026-12-14"],
    ["New company registration steps explained for first-time owners","A sample explainer on registering a private limited company.","Government Policies","Kantipur","2026-12-13"],
    ["Digital payment wallets expand to rural merchants","A sample story on QR payments reaching small shops outside cities.","Technology","Hamro Patro","2026-12-12"],
    ["Hydropower projects draw fresh private investment interest","A sample story on investor appetite for renewable energy projects.","Investment","The Kathmandu Post","2026-12-11"],
    ["Small retailers adapt to rising import costs","A sample story on pricing, supply chains, and margins for local shops.","Business","Kantipur","2026-12-10"],
    ["Tourism operators plan for the spring season","A sample story on bookings, hiring, and financing for travel businesses.","Business","Hamro Patro","2026-12-09"]
  ].map((a,i)=>({t:a[0],d:a[1],c:a[2],s:a[3],date:a[4],g:i%4}));
  const st={cat:"All News",src:"",sort:"new",q:""};
  const pat='<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 L30 70 L60 78 L100 40 L140 52 L200 10" fill="none" stroke="#fff" stroke-width="3"/><path d="M0 100 L0 90 L30 70 L60 78 L100 40 L140 52 L200 10 L200 100Z" fill="#fff" opacity=".2"/></svg>';
  $("#notice").textContent="Live feeds from Kantipur, The Kathmandu Post and Hamro Patro are not connected yet. The articles below are sample content, not live news.";
  const chips=()=>$("#tabs").innerHTML=CATS.map(c=>`<button class="chip" aria-pressed="${c===st.cat}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  function render(){
    const q=st.q.toLowerCase().trim();
    const list=items.filter(a=>(st.cat==="All News"||a.c===st.cat)&&(!st.src||a.s===st.src)&&(!q||(a.t+" "+a.d+" "+a.s+" "+a.c).toLowerCase().includes(q)))
      .sort((x,y)=>st.sort==="new"?y.date.localeCompare(x.date):x.date.localeCompare(y.date));
    $("#count").textContent=list.length+(list.length===1?" article":" articles");
    $("#grid").innerHTML=list.map(a=>`<article class="card news"><div class="thumb" style="--g:${GRAD[a.g]}" role="img" aria-label="Article thumbnail">${pat}</div><div class="body">
      <div class="badges"><span class="badge">${esc(a.c)}</span><span class="tag">Sample</span></div><h3>${esc(a.t)}</h3><p>${esc(a.d)}</p>
      <div class="foot"><span>${esc(a.s)}, ${fmtDate(a.date)}</span><a href="${PUB[a.s].url}" target="_blank" rel="noopener noreferrer">Visit ${esc(a.s)}</a></div></div></article>`).join("");
    $("#status").innerHTML=list.length?"":'<div class="empty"><b>No articles found.</b><br>Try a different keyword, or reset the filters.<br><button class="btn sm" id="reset">Reset filters</button></div>';
    const r=$("#reset");if(r)r.onclick=()=>{st.cat="All News";st.src="";st.q="";$("#q").value="";$("#src").value="";chips();render()};
  }
  $("#tabs").onclick=e=>{const b=e.target.closest(".chip");if(b){st.cat=b.dataset.c;chips();render()}};
  $("#src").innerHTML='<option value="">All sources</option>'+Object.keys(PUB).map(n=>`<option>${esc(n)}</option>`).join("");
  $("#src").onchange=e=>{st.src=e.target.value;render()};
  $("#sort").onchange=e=>{st.sort=e.target.value;render()};
  $("#q").oninput=e=>{st.q=e.target.value;render()};
  $("#pubs").innerHTML=Object.entries(PUB).map(([n,p])=>`<div class="card pub"><div class="lg" style="background:${p.color}" aria-hidden="true">${p.ini}</div><h3>${n}</h3><p>${p.blurb}</p><a class="btn sm sec" href="${p.url}" target="_blank" rel="noopener noreferrer">Visit ${n}</a></div>`).join("");
  /* Market snapshot: figures looked up on Dec 19, 2026 (latest published values, Dec 18). Not live. */
  const SNAP=[
    {k:"NEPSE index",v:"2,571.38",d:"+0.14 (+0.01%)",up:1,n:"Close, Fri Dec 18, 2026. Source: nepsetrading.com"},
    {k:"Gold, fine (per tola)",v:"Rs 249,200",d:"−Rs 700",up:0,n:"FENEGOSIDA rate, Dec 18, via Hamro Patro"},
    {k:"Silver (per tola)",v:"Rs 3,130",d:"−Rs 20",up:0,n:"FENEGOSIDA rate, Dec 18, via Hamro Patro"},
    {k:"US dollar (NRB rate)",v:"Rs 147.38 buy",d:"Rs 147.98 sell",up:1,n:"Nepal Rastra Bank, Dec 18, via moneymitra.com"},
    {k:"Inflation",v:"—",d:"",n:"Not connected yet"},{k:"Interest rates",v:"—",d:"",n:"Not connected yet"}];
  $("#mkSub").textContent="Latest published figures as of Dec 18, 2026. This is a snapshot, not live prices. Check the source before you trade or buy.";
  $("#mk").innerHTML=SNAP.map(s=>`<div class="card ind"><span>${esc(s.k)}</span><b>${esc(s.v)}</b>${s.d?`<em class="${s.up?"up":"dn"}">${esc(s.d)}</em>`:""}<small>${esc(s.n)}</small></div>`).join("");
  chips();render();
};

if(P[page])P[page]();
})();
