// AI Used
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

/* ---------- built-in demo account (for presentations) ---------- */
const DEMO={id:"demo",name:"Aarav Sharma",phone:"9800000000",email:"demo@buneko.com",business:"Sharma General Store",password:"Demo@1234"};
function demoData(){
  let a=20260101;const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  /* name, category, stock now, low-stock level, purchase price, selling price, average units sold per day */
  const P=[["Basmati Rice 5kg","Grocery",42,10,620,750,1.2],["Mustard Oil 1L","Grocery",18,8,260,320,.4],["Tea Leaves 500g","Grocery",6,8,310,400,.35],
    ["Instant Noodles (30 pack)","Grocery",55,15,420,540,1.5],["Notebook A4","Stationery",120,20,45,70,2],["Ballpoint Pens (box)","Stationery",0,10,90,140,.3],
    ["Mobile Charger","Electronics",14,5,350,550,.5],["Earphones","Electronics",9,5,280,480,.3],["Handwash 250ml","Household",4,6,95,140,.28]];
  const products=P.map((x,i)=>({id:"d"+(i+1),code:"P"+String(i+1).padStart(3,"0"),name:x[0],category:x[1],quantity:x[2],low_stock:x[3],purchase_price:x[4],selling_price:x[5]}));
  const sales=[];let n=0;
  for(let o=29;o>=0;o--){const day=new Date();day.setDate(day.getDate()-o);day.setHours(12,0,0,0);
    products.forEach((p,i)=>{const q=Math.round(rnd()*P[i][6]*2);if(q>0)sales.push({id:"ds"+(++n),pid:p.id,name:p.name,qty:q,price:p.selling_price,cost:p.purchase_price,date:ymd(day),ts:day.getTime()+i*60000})})}
  const h=3600000,now=Date.now();
  const updates=[{t:"Sold 3 × Notebook A4 for "+rs(210),at:now-1*h},{t:"Restocked Mobile Charger (+20)",at:now-5*h},{t:"Added product Handwash 250ml",at:now-26*h},{t:"Sold 2 × Basmati Rice 5kg for "+rs(1500),at:now-30*h},{t:"Created your Buneko account for "+DEMO.business,at:now-72*h}];
  return{products,sales,updates};
}
async function seedDemo(force){
  const list=users(),old=list.find(x=>x.id===DEMO.id);
  if(old&&!force)return;
  const u={id:DEMO.id,name:DEMO.name,phone:DEMO.phone,email:DEMO.email,business:DEMO.business,hash:await hash(DEMO.email,DEMO.password)};
  if(old&&old.avatar)u.avatar=old.avatar;
  write(K.users,[...list.filter(x=>x.id!==DEMO.id),u]);
  write(K.data+DEMO.id,demoData());
}
const demoReady=page==="login"?seedDemo(false):Promise.resolve();

/* ---------- route guard ---------- */
const user=session();
const AUTH=["login","signup"];
const PUBLIC=["welcome","login","signup","ideas"];
if(!PUBLIC.includes(page)&&!user){location.replace("login.html");return}
if((AUTH.includes(page)||page==="welcome")&&user){location.replace("home.html");return}

/* ---------- user data ---------- */
const db=()=>{const d=read(K.data+user.id,{});return{products:d.products||[],sales:d.sales||[],updates:d.updates||[]}};
const save=d=>write(K.data+user.id,d);
const note=(d,t)=>{d.updates.unshift({t,at:Date.now()});d.updates=d.updates.slice(0,15)};
const status=p=>p.quantity<=0?"out":p.quantity<=p.low_stock?"low":"ok";
const STAT={ok:["In stock","ok"],low:["Low stock","low"],out:["Out of stock","out"]};
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);if(m<1)return"Just now";if(m<60)return m+" min ago";const h=Math.round(m/60);if(h<24)return h+" hr ago";const d=Math.round(h/24);return d+(d===1?" day ago":" days ago")};

/* ---------- avatars ---------- */
const initials=n=>String(n).trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
const av=(u,cls="")=>u.avatar?`<img class="av ${cls}" src="${u.avatar}" alt="">`:`<span class="av ${cls}" aria-hidden="true">${esc(initials(u.name))}</span>`;
function squareImage(file,size){return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const c=document.createElement("canvas");c.width=c.height=size;const m=Math.min(img.width,img.height);
    c.getContext("2d").drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);URL.revokeObjectURL(url);res(c.toDataURL("image/jpeg",.85))};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("bad image"))};img.src=url})}
function setAvatar(data){const list=users(),i=list.findIndex(x=>x.id===user.id);if(i<0)return false;
  if(data)list[i].avatar=data;else delete list[i].avatar;
  if(!write(K.users,list))return false;if(data)user.avatar=data;else delete user.avatar;return true}

/* ---------- sidebar (all signed-in pages) ---------- */
function sidebar(){
  const el=$("#side");if(!el||!user)return;
  const links=[["home","Home","🏠"],["inventory","Inventory","📦"],["sales","Sales","💰"],["marketplace","Marketplaces","🛒"],["news","Business News","📰"]];
  el.innerHTML=`<div class="sbar"><a class="logo" href="home.html"><i>B</i>Buneko</a><button class="ib hb" id="hideSide" type="button" aria-label="Hide navigation" title="Hide navigation">«</button><button class="ib" id="menu" type="button" aria-label="Open menu" aria-expanded="false">☰</button></div>
  <nav aria-label="Main">${links.map(l=>`<a href="${l[0]}.html"${l[0]===page?' aria-current="page"':""}><span aria-hidden="true">${l[2]}</span>${l[1]}</a>`).join("")}</nav>
  <div class="me"><a class="mine" href="profile.html" title="Your profile">${av(user)}<div><b>${esc(user.name)}</b><small>${esc(user.business)}</small></div></a><button class="btn sm" id="logout">Log out</button></div>`;
  $("#menu").onclick=e=>{const o=el.classList.toggle("open");e.currentTarget.setAttribute("aria-expanded",o)};
  $("#logout").onclick=logout;
  /* hide / show the navigation bar (remembered) */
  const app=$(".app"),SK="buneko_side";
  if(read(SK,0))app.classList.add("collapsed");
  const setSide=h=>{app.classList.toggle("collapsed",h);write(SK,h?1:0)};
  const show=document.createElement("button");show.id="showSide";show.type="button";show.className="btn sm sec";show.textContent="☰ Menu";show.setAttribute("aria-label","Show navigation");
  const old=$("#showSide");if(old)old.remove();
  $("main",app).prepend(show);show.onclick=()=>setSide(false);$("#hideSide").onclick=()=>setSide(true);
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
    e.preventDefault();await demoReady;
    const email=f.elements.email.value.trim().toLowerCase(),pw=f.elements.password.value;
    if(!email||!pw){show("Enter your email address and password.","bad");return}
    const u=users().find(x=>x.email===email);
    if(!u||u.hash!==await hash(email,pw)){show("Email or password is incorrect. If you are new, create an account.","bad");return}
    login(u,f.elements.remember.checked);
    location.href="home.html";
  };
  $("#demoBtn").onclick=async()=>{await seedDemo(true);login(users().find(x=>x.id===DEMO.id),false);location.href="home.html"};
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
  const dlg=$("#pm"),f=$("#pf"),mdlg=$("#monthlyEmailModal");
  const FAST=20,MEDIUM=5; /* units sold in the last 30 days */
  const SPEED={fast:["Fast","ok"],medium:["Medium","low"],slow:["Slow","grey"]};
  let aiQ="mostSold",view=[],chart;
  const nextCode=d=>"P"+String(Math.max(0,...d.products.map(p=>parseInt(String(p.code).replace(/\D/g,""))||0))+1).padStart(3,"0");
  function info(d){
    const cut=new Date();cut.setDate(cut.getDate()-30);const c=ymd(cut),by={};
    d.sales.forEach(x=>{const o=by[x.pid]||(by[x.pid]={sold:0,recent:0});o.sold+=x.qty;if(x.date>=c)o.recent+=x.qty});
    return d.products.map(p=>{const o=by[p.id]||{sold:0,recent:0};return{...p,sold:o.sold,recent:o.recent,speed:o.recent>=FAST?"fast":o.recent>=MEDIUM?"medium":"slow"}});
  }
  function cats(){
    const d=db(),c=[...new Set(d.products.map(p=>p.category))].sort(),cur=$("#cat").value;
    $("#cat").innerHTML='<option value="">All categories</option>'+c.map(x=>`<option>${esc(x)}</option>`).join("");$("#cat").value=c.includes(cur)?cur:"";
    $("#cats").innerHTML=c.map(x=>`<option value="${esc(x)}">`).join("");
  }
  function answer(list){
    const el=$("#aiAnswerText");
    if(!list.length){el.innerHTML="<strong>No products found</strong> in the current view.";return}
    const b=n=>"<strong>"+esc(n)+"</strong>",max=k=>list.reduce((a,x)=>x[k]>a[k]?x:a,list[0]);
    let h;
    if(aiQ==="mostSold"){const t=max("sold");h=t.sold?`${b(t.name)} is the most sold product with <strong>${t.sold} sold</strong> (${t.quantity} left in stock).`:"No sales have been recorded for these products yet."}
    else if(aiQ==="leastStock"){const t=list.reduce((a,x)=>x.quantity<a.quantity?x:a,list[0]);h=`${b(t.name)} has the lowest stock: <strong>${t.quantity} left</strong> (${t.sold} sold).`}
    else if(aiQ==="totalSold")h=`Total items sold: <strong>${list.reduce((a,x)=>a+x.sold,0)}</strong>. Total remaining stock: <strong>${list.reduce((a,x)=>a+x.quantity,0)}</strong>.`;
    else if(aiQ==="fastMoving"){const t=max("recent");h=t.recent?`${b(t.name)} sells fastest: <strong>${t.recent} sold</strong> in the last 30 days (${t.quantity} left).`:"No sales in the last 30 days yet."}
    else{const r=list.filter(x=>status(x)!=="ok");h=r.length?"Needs restocking: "+r.map(x=>b(x.name)+" ("+x.quantity+" left)").join(", ")+".":"All products have enough stock right now."}
    el.innerHTML=h;
  }
  function extras(all){
    const n={fast:0,medium:0,slow:0};all.forEach(p=>n[p.speed]++);
    const c=$("#speedChart"),e=$("#spe"),noLib=!window.Chart,none=!all.length;
    if(chart){chart.destroy();chart=null}
    c.hidden=none||noLib;e.hidden=!(none||noLib);
    e.textContent=noLib?"Chart could not load. Check your internet connection.":"Add products to see how fast they sell.";
    if(!none&&!noLib)chart=new Chart(c,{type:"bar",data:{labels:["Fast","Medium","Slow"],datasets:[{data:[n.fast,n.medium,n.slow],backgroundColor:["#16c172","#f0b429","#9aa7b8"],borderRadius:8,barPercentage:.55}]},
      options:{responsive:true,plugins:{legend:{display:false},tooltip:{callbacks:{label:x=>x.parsed.y+" product(s)"}}},scales:{y:{beginAtZero:true,ticks:{stepSize:1,precision:0}},x:{grid:{display:false}}}}});
    const top=all.filter(p=>p.sold>0).sort((x,y)=>y.sold-x.sold).slice(0,4);
    $("#topSell").innerHTML=top.length?`<div class="list">${top.map((p,i)=>`<div class="li"><div class="rk"><span class="rank">${i+1}</span><div>${esc(p.name)}<small>${p.quantity} left</small></div></div><b>${p.sold} sold</b></div>`).join("")}</div>`:'<div class="empty">Best sellers appear after your first sale.</div>';
    $("#tot").innerHTML=`<span>Total left: ${all.reduce((a,x)=>a+x.quantity,0)}</span><span>Total sold: ${all.reduce((a,x)=>a+x.sold,0)}</span>`;
  }
  function render(){
    const d=db(),all=info(d),q=$("#q").value.trim().toLowerCase(),cat=$("#cat").value,st=$("#st").value;
    const list=all.filter(p=>(!q||(p.name+" "+p.code).toLowerCase().includes(q))&&(!cat||p.category===cat)&&(!st||status(p)===st));
    view=list;
    $("#rows").innerHTML=list.map(p=>{const s=STAT[status(p)],sp=SPEED[p.speed];return`<tr><td>${esc(p.code)}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td>${p.quantity} left</td><td>${p.sold} sold</td><td><span class="pill ${sp[1]}">${sp[0]}</span></td><td>${rs(p.purchase_price)}</td><td>${rs(p.selling_price)}</td><td><span class="pill ${s[1]}">${s[0]}</span></td>
      <td><div class="acts"><button class="btn sm" data-r="${p.id}">Restock</button><button class="btn sm sec" data-e="${p.id}">Edit</button><button class="btn sm danger" data-d="${p.id}">Delete</button></div></td></tr>`}).join("");
    $("#empty").innerHTML=list.length?"":d.products.length?'<div class="empty">No products match your search or filters.</div>':'<div class="empty">You have not added any products yet.<br><button class="btn sm" id="addEmpty">Add your first product</button></div>';
    const ae=$("#addEmpty");if(ae)ae.onclick=()=>open();
    answer(list);extras(all);
  }
  function open(p){
    f.reset();$("#pt").textContent=p?"Edit product":"Add product";f.elements.id.value=p?p.id:"";
    if(p){["name","category","quantity","low_stock","purchase_price","selling_price"].forEach(k=>f.elements[k].value=p[k]);f.elements.code.value=p.code}
    cats();dlg.showModal();f.elements.name.focus();
  }
  $("#add").onclick=()=>open();
  $("#add2").onclick=()=>open();
  $("#cancel").onclick=()=>dlg.close();
  $("#rows").onclick=e=>{
    const d=db(),b=e.target.closest("button");if(!b)return;
    if(b.dataset.e)open(d.products.find(p=>p.id===b.dataset.e));
    if(b.dataset.r){const p=d.products.find(x=>x.id===b.dataset.r),n=p?parseInt(prompt("Add how many units to "+p.name+"?","10")):0;
      if(p&&n>0){p.quantity+=n;note(d,"Restocked "+p.name+" (+"+n+")");save(d);render()}}
    if(b.dataset.d){const p=d.products.find(x=>x.id===b.dataset.d);
      if(p&&confirm('Delete "'+p.name+'"? Past sales are kept.')){d.products=d.products.filter(x=>x.id!==p.id);note(d,"Deleted product "+p.name);save(d);cats();render()}}
  };
  f.onsubmit=e=>{
    e.preventDefault();
    const d=db(),g=n=>f.elements[n].value.trim(),id=g("id"),code=g("code")||nextCode(d);
    if(d.products.some(p=>p.code.toLowerCase()===code.toLowerCase()&&p.id!==id)){alert("Product ID "+code+" is already used. Choose another or leave it blank.");return}
    const rec={name:g("name"),category:g("category"),code,quantity:Math.max(0,parseInt(g("quantity"))||0),low_stock:Math.max(0,parseInt(g("low_stock"))||0),purchase_price:+g("purchase_price")||0,selling_price:+g("selling_price")||0};
    if(id){Object.assign(d.products.find(p=>p.id===id),rec);note(d,"Updated product "+rec.name)}
    else{d.products.push({id:"p"+Date.now(),...rec});note(d,"Added product "+rec.name)}
    save(d);dlg.close();cats();render();
  };
  ["q","cat","st"].forEach(i=>$("#"+i).addEventListener("input",render));
  $("#aiChips").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;aiQ=b.dataset.q;$$(".chip",$("#aiChips")).forEach(c=>c.setAttribute("aria-pressed",c===b));answer(view)};

  /* monthly sales report by email */
  function report(){
    const d=db(),sales=d.sales.filter(x=>x.date.startsWith(today().slice(0,7))),per={};
    sales.forEach(x=>{const o=per[x.name]||(per[x.name]={q:0,r:0,p:0});o.q+=x.qty;o.r+=x.qty*x.price;o.p+=x.qty*(x.price-x.cost)});
    const month=new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"}),names=Object.keys(per).sort((a,b)=>per[b].r-per[a].r);
    const L=["MONTHLY SALES REPORT - "+user.business,"Month: "+month,"Generated: "+new Date().toLocaleString(),"","SALES BY PRODUCT"];
    if(names.length)names.forEach(n=>L.push(`- ${n}: ${per[n].q} sold, revenue ${rs(per[n].r)}, profit ${rs(per[n].p)}`));else L.push("- No sales recorded this month.");
    const sum=k=>names.reduce((a,n)=>a+per[n][k],0);
    L.push("","SUMMARY","Transactions: "+sales.length,"Items sold: "+sum("q"),"Revenue: "+rs(sum("r")),"Estimated profit: "+rs(sum("p")),"","LOW OR OUT OF STOCK");
    const low=d.products.filter(p=>status(p)!=="ok");
    if(low.length)low.forEach(p=>L.push(`- ${p.name}: ${p.quantity} left`));else L.push("- None");
    L.push("","Sent from Buneko.");return L.join("\n");
  }
  $("#btnSendMonthlyEmail").onclick=()=>{
    $("#emSubject").value="Monthly sales report - "+user.business+" - "+new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"});
    $("#emBody").value=report();mdlg.showModal();
  };
  $("#btnEmailCancel").onclick=()=>mdlg.close();
  $("#btnCopyReport").onclick=async e=>{
    const b=e.currentTarget;
    try{await navigator.clipboard.writeText($("#emBody").value);b.textContent="Copied";setTimeout(()=>b.textContent="Copy report",1500)}
    catch(err){alert("Could not copy automatically. Select the report text and copy it manually.")}
  };
  $("#emForm").onsubmit=e=>{
    e.preventDefault();
    const u="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent($("#emTo").value.trim())+"&su="+encodeURIComponent($("#emSubject").value.trim())+"&body="+encodeURIComponent($("#emBody").value);
    window.open(u,"_blank");mdlg.close();
  };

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
  const charts={};
  function mk(old,sel,emptySel,labels,data,label,type,color){
    if(old)old.destroy();
    const c=$(sel),e=$(emptySel);if(!c)return null;
    const none=!labels.length,noLib=!window.Chart;
    c.hidden=none||noLib;e.hidden=!(none||noLib);
    e.textContent=noLib?"Chart could not load. Check your internet connection.":"No sales to chart yet.";
    if(none||noLib)return null;
    return new Chart(c,{type,data:{labels,datasets:[{label,data,backgroundColor:type==="line"?"rgba(11,31,58,.12)":color,borderColor:color,borderRadius:6,fill:type==="line",tension:.3,pointRadius:4}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true},x:{grid:{display:false}}}}});
  }
  function render(){
    const d=db(),from=$("#from").value,to=$("#to").value;
    const list=d.sales.filter(s=>(!from||s.date>=from)&&(!to||s.date<=to)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
    const rev=list.reduce((a,s)=>a+s.qty*s.price,0),cost=list.reduce((a,s)=>a+s.qty*s.cost,0),units=list.reduce((a,s)=>a+s.qty,0);
    $("#cards").innerHTML=stat("Revenue",rs(rev),from||to?"in selected dates":"all time")+stat("Transactions",list.length,"sales recorded")+stat("Items sold",units,"units")+stat("Estimated profit",rs(rev-cost),"revenue minus purchase cost");
    $("#rows").innerHTML=list.map(s=>`<tr><td>${fmtDate(s.date)}</td><td><b>${esc(s.name)}</b></td><td>${s.qty}</td><td>${rs(s.price)}</td><td>${rs(s.qty*s.price)}</td></tr>`).join("");
    $("#empty").innerHTML=list.length?"":`<div class="empty">${d.sales.length?"No sales in these dates.":"No sales recorded yet."}</div>`;
    const by={},pr={},tp={};
    list.forEach(x=>{by[x.date]=(by[x.date]||0)+x.qty*x.price;pr[x.date]=(pr[x.date]||0)+x.qty*(x.price-x.cost);tp[x.name]=(tp[x.name]||0)+x.qty});
    const keys=Object.keys(by).sort().slice(-14);
    const lab=keys.map(k=>new Date(k+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}));
    charts.s=mk(charts.s,"#chart","#se",lab,keys.map(k=>by[k]),"Sales (Rs)","bar","#16c172");
    charts.p=mk(charts.p,"#pchart","#pe",lab,keys.map(k=>Math.round(pr[k]*100)/100),"Profit (Rs)","line","#0b1f3a");
    const top=Object.entries(tp).sort((x,y)=>y[1]-x[1]).slice(0,5);
    $("#top").innerHTML=top.length?`<div class="list">${top.map(t=>`<div class="li"><span>${esc(t[0])}</span><b>${t[1]} sold</b></div>`).join("")}</div>`:'<div class="empty">Best-selling products appear after your first sale.</div>';
  }
  ["from","to"].forEach(i=>$("#"+i).addEventListener("input",render));
  $("#clear").onclick=()=>{$("#from").value="";$("#to").value="";render()};
  form();render();
  if(new URLSearchParams(location.search).get("new")){const s=$("#sf");if(s)s.elements.qty.focus()}
};

/* profile */
P.profile=()=>{
  const msg=(t,c)=>{const m=$("#pmsg");m.textContent=t;m.className="msg "+c;m.hidden=!t};
  function draw(){
    $("#pav").innerHTML=av(user,"xl");
    $("#prm").hidden=!user.avatar;
    $("#pinfo").innerHTML=`<dt>Name</dt><dd>${esc(user.name)}</dd><dt>Business</dt><dd>${esc(user.business)}</dd><dt>Email</dt><dd>${esc(user.email)}</dd><dt>Phone</dt><dd>${esc(user.phone||"Not set")}</dd>`;
    sidebar();
  }
  $("#pfile").onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    if(!/^image\//.test(f.type)){msg("Choose an image file (JPG, PNG or WebP).","bad");return}
    if(f.size>8*1024*1024){msg("Choose an image smaller than 8 MB.","bad");return}
    try{const data=await squareImage(f,192);
      if(setAvatar(data)){msg("Profile picture updated.","ok");draw()}else msg("Could not save the picture. Allow site storage and try again.","bad")}
    catch(err){msg("That image could not be read. Try another file.","bad")}
    e.target.value="";
  };
  $("#prm").onclick=()=>{if(setAvatar(null)){msg("Profile picture removed.","ok");draw()}};
  draw();
};

/* marketplaces (placeholders: see js/marketplaces.js) */
P.marketplace=()=>{
  const MP=window.BunekoMarketplaces||{},KEY="buneko_mp_"+user.id;
  const cfg=()=>read(KEY,{});
  function render(){
    const c=cfg();
    $("#mps").innerHTML=Object.values(MP).map(m=>{
      const on=c[m.id]&&c[m.id].saved;
      return `<article class="card mp" data-id="${m.id}"><div class="head"><div class="lg" style="background:${m.color}" aria-hidden="true">${m.ini}</div><div><h3 style="margin:0">${esc(m.name)}</h3><span class="pill ${on?"low":"out"}">${on?"Saved, sync not live":"Not connected"}</span></div></div>
      <p class="muted">${esc(m.blurb)}</p>
      <form novalidate>${m.fields.map(f=>`<label>${esc(f.label)}<input name="${f.k}" value="${esc((c[m.id]||{})[f.k]||"")}" autocomplete="off"></label>`).join("")}
      <div class="row"><button class="btn sm" type="submit">${on?"Update details":"Save details"}</button><button class="btn sm sec" type="button" data-sync>Sync products and orders</button>${on?'<button class="btn sm danger" type="button" data-off>Disconnect</button>':""}</div></form>
      <p class="msg" hidden role="status"></p><p class="note2">${m.note}</p></article>`}).join("");
  }
  $("#mps").addEventListener("submit",e=>{
    e.preventDefault();const card=e.target.closest(".mp"),id=card.dataset.id,c=cfg();
    c[id]={saved:true};MP[id].fields.forEach(f=>c[id][f.k]=e.target.elements[f.k].value.trim());
    write(KEY,c);render();
  });
  $("#mps").addEventListener("click",async e=>{
    const card=e.target.closest(".mp");if(!card)return;const id=card.dataset.id,m=MP[id],box=$(".msg",card);
    if(e.target.matches("[data-off]")){const c=cfg();delete c[id];write(KEY,c);render()}
    if(e.target.matches("[data-sync]")){
      box.hidden=false;box.className="msg ok";box.textContent="Syncing…";
      try{const r=await m.fetchOrders(cfg()[id]||{});box.textContent="Fetched "+r.length+" orders."}
      catch(err){box.className="msg bad";box.textContent=err.message}
    }
  });
  render();
};

/* business ideas (public page: works before signup) */
P.ideas=()=>{
  const B=window.BunekoIdeas,KEY="buneko_ideas",f=$("#ideaForm");
  if(user)$("#topnav").innerHTML='<a class="login" href="home.html">Back to home</a>';
  const opts=(id,name,list,type)=>$("#o-"+id).innerHTML=list.map(x=>`<label class="opt"><input type="${type}" name="${name}" value="${x[0]}"><span>${esc(x[1])}</span></label>`).join("");
  opts("interests","interests",B.INTERESTS,"checkbox");opts("skills","skills",B.SKILLS,"checkbox");opts("strengths","strengths",B.STRENGTHS,"checkbox");
  opts("work","work",B.WORK,"checkbox");opts("hours","hours",B.HOURS,"radio");opts("location","location",B.LOCATION,"radio");opts("team","team",B.TEAM,"radio");
  opts("exp","exp",B.EXP,"radio");opts("risk","risk",B.RISK,"radio");opts("speed","speed",B.SPEED,"radio");opts("goal","goal",B.GOAL,"radio");
  $("#o-cap").innerHTML=B.CAP_PRESETS.map(v=>`<button class="chip" type="button" data-cap="${v}">${B.rsf(v)}</button>`).join("");
  $("#o-cap").onclick=e=>{const b=e.target.closest("[data-cap]");if(b)$("#capital").value=b.dataset.cap};
  const DEFAULTS={hours:"15",location:"city",team:"solo",exp:"0",risk:"2",speed:"mid",goal:"side"};
  const vals=n=>$$(`input[name="${n}"]:checked`,f).map(i=>i.value);
  function apply(a){
    $$("input[type=checkbox],input[type=radio]",f).forEach(i=>i.checked=false);
    ["interests","skills","strengths","work"].forEach(n=>(a[n]||[]).forEach(v=>{const i=$(`input[name="${n}"][value="${v}"]`,f);if(i)i.checked=true}));
    Object.keys(DEFAULTS).forEach(n=>{const i=$(`input[name="${n}"][value="${a[n]!=null?a[n]:DEFAULTS[n]}"]`,f);if(i)i.checked=true});
    $("#capital").value=a.capital!=null?a.capital:"";
  }
  function collect(){return{interests:vals("interests"),skills:vals("skills"),strengths:vals("strengths"),work:vals("work"),
    capital:parseFloat($("#capital").value),hours:+vals("hours")[0],location:vals("location")[0],team:vals("team")[0],exp:+vals("exp")[0],risk:+vals("risk")[0],speed:vals("speed")[0],goal:vals("goal")[0]}}
  const li=a=>a.map(x=>`<li>${esc(x)}</li>`).join("");
  function show(res){
    const box=$("#results"),cta=user?'<a class="btn" href="home.html">Back to home</a>':'<a class="btn" href="signup.html">Create account</a>';
    if(!res.length){box.innerHTML='<div class="card empty" style="margin-top:24px"><b>No ideas fit these answers yet.</b><br>The lowest startup cost in our list is about '+B.rsf(Math.min(...B.IDEAS.map(i=>i.capMin)))+'. Try a higher starting amount, more weekly hours or a different place to work, then show ideas again.</div>';return}
    box.innerHTML=`<h2 style="margin:32px 0 6px">Your top ${res.length} ideas</h2><p class="sub">Best match first. Each score shows how well the idea fits your answers.</p>`+res.map(r=>{
      const i=r.idea,lb=B.label(r.score),pc=r.score>=75?"ok":r.score>=55?"low":"grey";
      return `<article class="card idea"><div class="ihead"><div class="ie" aria-hidden="true">${i.e}</div><div class="it"><h3>${esc(i.name)}</h3><span class="pill ${pc}">${lb}</span></div><div class="score"><b>${r.score}%</b><small>match</small></div></div>
      <p>${esc(i.blurb)}</p>
      <div class="facts"><div><small>Typical startup cost</small><b>${B.rsf(i.capMin)} to ${B.rsf(i.capMax)}</b></div><div><small>Time needed</small><b>About ${i.hours} hrs a week</b></div><div><small>First profit</small><b>${B.PROFIT[i.profit]}</b></div><div><small>Risk</small><b>${B.RISKL[i.risk]}</b></div></div>
      <div class="cols"><div><h4>Why it fits you</h4>${r.why.length?`<ul>${li(r.why)}</ul>`:'<p class="muted">It fits your money, time and situation. Add interests and skills for a closer match.</p>'}</div><div><h4>Keep in mind</h4><ul>${li(r.warn)}</ul></div></div>
      <h4>First steps</h4><ol>${li(i.steps)}</ol></article>`}).join("")+
      `<div class="card cta"><div><h3 style="margin-bottom:4px">Ready to start?</h3><p class="muted">${user?"Track your products, stock, sales and profit in Buneko.":"Create a free Buneko account to track your products, stock, sales and profit from day one."}</p></div>${cta}</div>`;
    box.scrollIntoView({behavior:"smooth"});
  }
  f.onsubmit=e=>{
    e.preventDefault();const a=collect(),err=$("#iderr");
    let m="";
    if(!(a.capital>=0))m="Enter how much you can invest to start. Use 0 if you have no money to invest yet.";
    else if(!a.interests.length&&!a.skills.length)m="Pick at least one interest or skill so we can match ideas to you.";
    err.textContent=m;err.hidden=!m;if(m){(a.capital>=0?$("#o-interests"):$("#capital")).scrollIntoView({block:"center"});return}
    write(KEY,a);show(B.recommend(a));
  };
  $("#reset").onclick=()=>{try{localStorage.removeItem(KEY)}catch(e){}apply({});$("#results").innerHTML="";$("#iderr").hidden=true;window.scrollTo({top:0,behavior:"smooth"})};
  apply(read(KEY,{}));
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

/* ---------- built-in demo account (for presentations) ---------- */
const DEMO={avatar:"assets/demo-profile.jpg",id:"demo",name:"Aarav Sharma",phone:"9800000000",email:"demo@buneko.com",business:"Sharma General Store",password:"Demo@1234"};
function demoData(){
  let a=20260101;const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  /* name, category, stock now, low-stock level, purchase price, selling price, average units sold per day */
  const P=[["Basmati Rice 5kg","Grocery",42,10,620,750,1.2],["Mustard Oil 1L","Grocery",18,8,260,320,.4],["Tea Leaves 500g","Grocery",6,8,310,400,.35],
    ["Instant Noodles (30 pack)","Grocery",55,15,420,540,1.5],["Notebook A4","Stationery",120,20,45,70,2],["Ballpoint Pens (box)","Stationery",0,10,90,140,.3],
    ["Mobile Charger","Electronics",14,5,350,550,.5],["Earphones","Electronics",9,5,280,480,.3],["Handwash 250ml","Household",4,6,95,140,.28]];
  const products=P.map((x,i)=>({id:"d"+(i+1),code:"P"+String(i+1).padStart(3,"0"),name:x[0],category:x[1],quantity:x[2],low_stock:x[3],purchase_price:x[4],selling_price:x[5]}));
  const sales=[];let n=0;
  for(let o=29;o>=0;o--){const day=new Date();day.setDate(day.getDate()-o);day.setHours(12,0,0,0);
    products.forEach((p,i)=>{const q=Math.round(rnd()*P[i][6]*2);if(q>0)sales.push({id:"ds"+(++n),pid:p.id,name:p.name,qty:q,price:p.selling_price,cost:p.purchase_price,date:ymd(day),ts:day.getTime()+i*60000})})}
  const h=3600000,now=Date.now();
  const updates=[{t:"Sold 3 × Notebook A4 for "+rs(210),at:now-1*h},{t:"Restocked Mobile Charger (+20)",at:now-5*h},{t:"Added product Handwash 250ml",at:now-26*h},{t:"Sold 2 × Basmati Rice 5kg for "+rs(1500),at:now-30*h},{t:"Created your Buneko account for "+DEMO.business,at:now-72*h}];
  return{products,sales,updates};
}
async function seedDemo(force){
  const list=users(),old=list.find(x=>x.id===DEMO.id);
  if(old&&!force){if(!old.avatar){old.avatar=DEMO.avatar;write(K.users,list)}return}
  const u={id:DEMO.id,name:DEMO.name,phone:DEMO.phone,email:DEMO.email,business:DEMO.business,hash:await hash(DEMO.email,DEMO.password)};
  u.avatar=(old&&old.avatar)||DEMO.avatar;
  write(K.users,[...list.filter(x=>x.id!==DEMO.id),u]);
  write(K.data+DEMO.id,demoData());
}
const demoReady=page==="login"?seedDemo(false):Promise.resolve();

/* ---------- route guard ---------- */
const user=session();
const AUTH=["login","signup"];
const PUBLIC=["welcome","login","signup","ideas"];
if(!PUBLIC.includes(page)&&!user){location.replace("login.html");return}
if((AUTH.includes(page)||page==="welcome")&&user){location.replace("home.html");return}

/* ---------- user data ---------- */
const db=()=>{const d=read(K.data+user.id,{});return{products:d.products||[],sales:d.sales||[],updates:d.updates||[]}};
const save=d=>write(K.data+user.id,d);
const note=(d,t)=>{d.updates.unshift({t,at:Date.now()});d.updates=d.updates.slice(0,15)};
const status=p=>p.quantity<=0?"out":p.quantity<=p.low_stock?"low":"ok";
const STAT={ok:["In stock","ok"],low:["Low stock","low"],out:["Out of stock","out"]};
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);if(m<1)return"Just now";if(m<60)return m+" min ago";const h=Math.round(m/60);if(h<24)return h+" hr ago";const d=Math.round(h/24);return d+(d===1?" day ago":" days ago")};

/* ---------- avatars ---------- */
const initials=n=>String(n).trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
const av=(u,cls="")=>u.avatar?`<img class="av ${cls}" src="${u.avatar}" alt="">`:`<span class="av ${cls}" aria-hidden="true">${esc(initials(u.name))}</span>`;
function squareImage(file,size){return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const c=document.createElement("canvas");c.width=c.height=size;const m=Math.min(img.width,img.height);
    c.getContext("2d").drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);URL.revokeObjectURL(url);res(c.toDataURL("image/jpeg",.85))};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("bad image"))};img.src=url})}
function setAvatar(data){const list=users(),i=list.findIndex(x=>x.id===user.id);if(i<0)return false;
  if(data)list[i].avatar=data;else delete list[i].avatar;
  if(!write(K.users,list))return false;if(data)user.avatar=data;else delete user.avatar;return true}

/* ---------- sidebar (all signed-in pages) ---------- */
function sidebar(){
  const el=$("#side");if(!el||!user)return;
  const links=[["home","Home","🏠"],["inventory","Inventory","📦"],["sales","Sales","💰"],["marketplace","Marketplaces","🛒"],["news","Business News","📰"]];
  el.innerHTML=`<div class="sbar"><a class="logo" href="home.html"><i>B</i>Buneko</a><button class="ib hb" id="hideSide" type="button" aria-label="Hide navigation" title="Hide navigation">«</button><button class="ib" id="menu" type="button" aria-label="Open menu" aria-expanded="false">☰</button></div>
  <nav aria-label="Main">${links.map(l=>`<a href="${l[0]}.html"${l[0]===page?' aria-current="page"':""}><span aria-hidden="true">${l[2]}</span>${l[1]}</a>`).join("")}</nav>
  <div class="me"><a class="mine" href="profile.html" title="Your profile">${av(user)}<div><b>${esc(user.name)}</b><small>${esc(user.business)}</small></div></a><button class="btn sm" id="logout">Log out</button></div>`;
  $("#menu").onclick=e=>{const o=el.classList.toggle("open");e.currentTarget.setAttribute("aria-expanded",o)};
  $("#logout").onclick=logout;
  /* hide / show the navigation bar (remembered) */
  const app=$(".app"),SK="buneko_side";
  if(read(SK,0))app.classList.add("collapsed");
  const setSide=h=>{app.classList.toggle("collapsed",h);write(SK,h?1:0)};
  const show=document.createElement("button");show.id="showSide";show.type="button";show.className="btn sm sec";show.textContent="☰ Menu";show.setAttribute("aria-label","Show navigation");
  const old=$("#showSide");if(old)old.remove();
  $("main",app).prepend(show);show.onclick=()=>setSide(false);$("#hideSide").onclick=()=>setSide(true);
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
    e.preventDefault();await demoReady;
    const email=f.elements.email.value.trim().toLowerCase(),pw=f.elements.password.value;
    if(!email||!pw){show("Enter your email address and password.","bad");return}
    const u=users().find(x=>x.email===email);
    if(!u||u.hash!==await hash(email,pw)){show("Email or password is incorrect. If you are new, create an account.","bad");return}
    login(u,f.elements.remember.checked);
    location.href="home.html";
  };
  $("#demoBtn").onclick=async()=>{await seedDemo(true);login(users().find(x=>x.id===DEMO.id),false);location.href="home.html"};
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
  const dlg=$("#pm"),f=$("#pf"),mdlg=$("#monthlyEmailModal");
  const FAST=20,MEDIUM=5; /* units sold in the last 30 days */
  const SPEED={fast:["Fast","ok"],medium:["Medium","low"],slow:["Slow","grey"]};
  let aiQ="mostSold",view=[],chart;
  const nextCode=d=>"P"+String(Math.max(0,...d.products.map(p=>parseInt(String(p.code).replace(/\D/g,""))||0))+1).padStart(3,"0");
  function info(d){
    const cut=new Date();cut.setDate(cut.getDate()-30);const c=ymd(cut),by={};
    d.sales.forEach(x=>{const o=by[x.pid]||(by[x.pid]={sold:0,recent:0});o.sold+=x.qty;if(x.date>=c)o.recent+=x.qty});
    return d.products.map(p=>{const o=by[p.id]||{sold:0,recent:0};return{...p,sold:o.sold,recent:o.recent,speed:o.recent>=FAST?"fast":o.recent>=MEDIUM?"medium":"slow"}});
  }
  function cats(){
    const d=db(),c=[...new Set(d.products.map(p=>p.category))].sort(),cur=$("#cat").value;
    $("#cat").innerHTML='<option value="">All categories</option>'+c.map(x=>`<option>${esc(x)}</option>`).join("");$("#cat").value=c.includes(cur)?cur:"";
    $("#cats").innerHTML=c.map(x=>`<option value="${esc(x)}">`).join("");
  }
  function answer(list){
    const el=$("#aiAnswerText");
    if(!list.length){el.innerHTML="<strong>No products found</strong> in the current view.";return}
    const b=n=>"<strong>"+esc(n)+"</strong>",max=k=>list.reduce((a,x)=>x[k]>a[k]?x:a,list[0]);
    let h;
    if(aiQ==="mostSold"){const t=max("sold");h=t.sold?`${b(t.name)} is the most sold product with <strong>${t.sold} sold</strong> (${t.quantity} left in stock).`:"No sales have been recorded for these products yet."}
    else if(aiQ==="leastStock"){const t=list.reduce((a,x)=>x.quantity<a.quantity?x:a,list[0]);h=`${b(t.name)} has the lowest stock: <strong>${t.quantity} left</strong> (${t.sold} sold).`}
    else if(aiQ==="totalSold")h=`Total items sold: <strong>${list.reduce((a,x)=>a+x.sold,0)}</strong>. Total remaining stock: <strong>${list.reduce((a,x)=>a+x.quantity,0)}</strong>.`;
    else if(aiQ==="fastMoving"){const t=max("recent");h=t.recent?`${b(t.name)} sells fastest: <strong>${t.recent} sold</strong> in the last 30 days (${t.quantity} left).`:"No sales in the last 30 days yet."}
    else{const r=list.filter(x=>status(x)!=="ok");h=r.length?"Needs restocking: "+r.map(x=>b(x.name)+" ("+x.quantity+" left)").join(", ")+".":"All products have enough stock right now."}
    el.innerHTML=h;
  }
  function extras(all){
    const n={fast:0,medium:0,slow:0};all.forEach(p=>n[p.speed]++);
    const c=$("#speedChart"),e=$("#spe"),noLib=!window.Chart,none=!all.length;
    if(chart){chart.destroy();chart=null}
    c.hidden=none||noLib;e.hidden=!(none||noLib);
    e.textContent=noLib?"Chart could not load. Check your internet connection.":"Add products to see how fast they sell.";
    if(!none&&!noLib)chart=new Chart(c,{type:"bar",data:{labels:["Fast","Medium","Slow"],datasets:[{data:[n.fast,n.medium,n.slow],backgroundColor:["#16c172","#f0b429","#9aa7b8"],borderRadius:8,barPercentage:.55}]},
      options:{responsive:true,plugins:{legend:{display:false},tooltip:{callbacks:{label:x=>x.parsed.y+" product(s)"}}},scales:{y:{beginAtZero:true,ticks:{stepSize:1,precision:0}},x:{grid:{display:false}}}}});
    const top=all.filter(p=>p.sold>0).sort((x,y)=>y.sold-x.sold).slice(0,4);
    $("#topSell").innerHTML=top.length?`<div class="list">${top.map((p,i)=>`<div class="li"><div class="rk"><span class="rank">${i+1}</span><div>${esc(p.name)}<small>${p.quantity} left</small></div></div><b>${p.sold} sold</b></div>`).join("")}</div>`:'<div class="empty">Best sellers appear after your first sale.</div>';
    $("#tot").innerHTML=`<span>Total left: ${all.reduce((a,x)=>a+x.quantity,0)}</span><span>Total sold: ${all.reduce((a,x)=>a+x.sold,0)}</span>`;
  }
  function render(){
    const d=db(),all=info(d),q=$("#q").value.trim().toLowerCase(),cat=$("#cat").value,st=$("#st").value;
    const list=all.filter(p=>(!q||(p.name+" "+p.code).toLowerCase().includes(q))&&(!cat||p.category===cat)&&(!st||status(p)===st));
    view=list;
    $("#rows").innerHTML=list.map(p=>{const s=STAT[status(p)],sp=SPEED[p.speed];return`<tr><td>${esc(p.code)}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td>${p.quantity} left</td><td>${p.sold} sold</td><td><span class="pill ${sp[1]}">${sp[0]}</span></td><td>${rs(p.purchase_price)}</td><td>${rs(p.selling_price)}</td><td><span class="pill ${s[1]}">${s[0]}</span></td>
      <td><div class="acts"><button class="btn sm" data-r="${p.id}">Restock</button><button class="btn sm sec" data-e="${p.id}">Edit</button><button class="btn sm danger" data-d="${p.id}">Delete</button></div></td></tr>`}).join("");
    $("#empty").innerHTML=list.length?"":d.products.length?'<div class="empty">No products match your search or filters.</div>':'<div class="empty">You have not added any products yet.<br><button class="btn sm" id="addEmpty">Add your first product</button></div>';
    const ae=$("#addEmpty");if(ae)ae.onclick=()=>open();
    answer(list);extras(all);
  }
  function open(p){
    f.reset();$("#pt").textContent=p?"Edit product":"Add product";f.elements.id.value=p?p.id:"";
    if(p){["name","category","quantity","low_stock","purchase_price","selling_price"].forEach(k=>f.elements[k].value=p[k]);f.elements.code.value=p.code}
    cats();dlg.showModal();f.elements.name.focus();
  }
  $("#add").onclick=()=>open();
  $("#add2").onclick=()=>open();
  $("#cancel").onclick=()=>dlg.close();
  $("#rows").onclick=e=>{
    const d=db(),b=e.target.closest("button");if(!b)return;
    if(b.dataset.e)open(d.products.find(p=>p.id===b.dataset.e));
    if(b.dataset.r){const p=d.products.find(x=>x.id===b.dataset.r),n=p?parseInt(prompt("Add how many units to "+p.name+"?","10")):0;
      if(p&&n>0){p.quantity+=n;note(d,"Restocked "+p.name+" (+"+n+")");save(d);render()}}
    if(b.dataset.d){const p=d.products.find(x=>x.id===b.dataset.d);
      if(p&&confirm('Delete "'+p.name+'"? Past sales are kept.')){d.products=d.products.filter(x=>x.id!==p.id);note(d,"Deleted product "+p.name);save(d);cats();render()}}
  };
  f.onsubmit=e=>{
    e.preventDefault();
    const d=db(),g=n=>f.elements[n].value.trim(),id=g("id"),code=g("code")||nextCode(d);
    if(d.products.some(p=>p.code.toLowerCase()===code.toLowerCase()&&p.id!==id)){alert("Product ID "+code+" is already used. Choose another or leave it blank.");return}
    const rec={name:g("name"),category:g("category"),code,quantity:Math.max(0,parseInt(g("quantity"))||0),low_stock:Math.max(0,parseInt(g("low_stock"))||0),purchase_price:+g("purchase_price")||0,selling_price:+g("selling_price")||0};
    if(id){Object.assign(d.products.find(p=>p.id===id),rec);note(d,"Updated product "+rec.name)}
    else{d.products.push({id:"p"+Date.now(),...rec});note(d,"Added product "+rec.name)}
    save(d);dlg.close();cats();render();
  };
  ["q","cat","st"].forEach(i=>$("#"+i).addEventListener("input",render));
  $("#aiChips").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;aiQ=b.dataset.q;$$(".chip",$("#aiChips")).forEach(c=>c.setAttribute("aria-pressed",c===b));answer(view)};

  /* monthly sales report by email */
  function report(){
    const d=db(),sales=d.sales.filter(x=>x.date.startsWith(today().slice(0,7))),per={};
    sales.forEach(x=>{const o=per[x.name]||(per[x.name]={q:0,r:0,p:0});o.q+=x.qty;o.r+=x.qty*x.price;o.p+=x.qty*(x.price-x.cost)});
    const month=new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"}),names=Object.keys(per).sort((a,b)=>per[b].r-per[a].r);
    const L=["MONTHLY SALES REPORT - "+user.business,"Month: "+month,"Generated: "+new Date().toLocaleString(),"","SALES BY PRODUCT"];
    if(names.length)names.forEach(n=>L.push(`- ${n}: ${per[n].q} sold, revenue ${rs(per[n].r)}, profit ${rs(per[n].p)}`));else L.push("- No sales recorded this month.");
    const sum=k=>names.reduce((a,n)=>a+per[n][k],0);
    L.push("","SUMMARY","Transactions: "+sales.length,"Items sold: "+sum("q"),"Revenue: "+rs(sum("r")),"Estimated profit: "+rs(sum("p")),"","LOW OR OUT OF STOCK");
    const low=d.products.filter(p=>status(p)!=="ok");
    if(low.length)low.forEach(p=>L.push(`- ${p.name}: ${p.quantity} left`));else L.push("- None");
    L.push("","Sent from Buneko.");return L.join("\n");
  }
  $("#btnSendMonthlyEmail").onclick=()=>{
    $("#emSubject").value="Monthly sales report - "+user.business+" - "+new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"});
    $("#emBody").value=report();mdlg.showModal();
  };
  $("#btnEmailCancel").onclick=()=>mdlg.close();
  $("#btnCopyReport").onclick=async e=>{
    const b=e.currentTarget;
    try{await navigator.clipboard.writeText($("#emBody").value);b.textContent="Copied";setTimeout(()=>b.textContent="Copy report",1500)}
    catch(err){alert("Could not copy automatically. Select the report text and copy it manually.")}
  };
  $("#emForm").onsubmit=e=>{
    e.preventDefault();
    const u="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent($("#emTo").value.trim())+"&su="+encodeURIComponent($("#emSubject").value.trim())+"&body="+encodeURIComponent($("#emBody").value);
    window.open(u,"_blank");mdlg.close();
  };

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
  const charts={};
  function mk(old,sel,emptySel,labels,data,label,type,color){
    if(old)old.destroy();
    const c=$(sel),e=$(emptySel);if(!c)return null;
    const none=!labels.length,noLib=!window.Chart;
    c.hidden=none||noLib;e.hidden=!(none||noLib);
    e.textContent=noLib?"Chart could not load. Check your internet connection.":"No sales to chart yet.";
    if(none||noLib)return null;
    return new Chart(c,{type,data:{labels,datasets:[{label,data,backgroundColor:type==="line"?"rgba(11,31,58,.12)":color,borderColor:color,borderRadius:6,fill:type==="line",tension:.3,pointRadius:4}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true},x:{grid:{display:false}}}}});
  }
  function render(){
    const d=db(),from=$("#from").value,to=$("#to").value;
    const list=d.sales.filter(s=>(!from||s.date>=from)&&(!to||s.date<=to)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
    const rev=list.reduce((a,s)=>a+s.qty*s.price,0),cost=list.reduce((a,s)=>a+s.qty*s.cost,0),units=list.reduce((a,s)=>a+s.qty,0);
    $("#cards").innerHTML=stat("Revenue",rs(rev),from||to?"in selected dates":"all time")+stat("Transactions",list.length,"sales recorded")+stat("Items sold",units,"units")+stat("Estimated profit",rs(rev-cost),"revenue minus purchase cost");
    $("#rows").innerHTML=list.map(s=>`<tr><td>${fmtDate(s.date)}</td><td><b>${esc(s.name)}</b></td><td>${s.qty}</td><td>${rs(s.price)}</td><td>${rs(s.qty*s.price)}</td></tr>`).join("");
    $("#empty").innerHTML=list.length?"":`<div class="empty">${d.sales.length?"No sales in these dates.":"No sales recorded yet."}</div>`;
    const by={},pr={},tp={};
    list.forEach(x=>{by[x.date]=(by[x.date]||0)+x.qty*x.price;pr[x.date]=(pr[x.date]||0)+x.qty*(x.price-x.cost);tp[x.name]=(tp[x.name]||0)+x.qty});
    const keys=Object.keys(by).sort().slice(-14);
    const lab=keys.map(k=>new Date(k+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}));
    charts.s=mk(charts.s,"#chart","#se",lab,keys.map(k=>by[k]),"Sales (Rs)","bar","#16c172");
    charts.p=mk(charts.p,"#pchart","#pe",lab,keys.map(k=>Math.round(pr[k]*100)/100),"Profit (Rs)","line","#0b1f3a");
    const top=Object.entries(tp).sort((x,y)=>y[1]-x[1]).slice(0,5);
    $("#top").innerHTML=top.length?`<div class="list">${top.map(t=>`<div class="li"><span>${esc(t[0])}</span><b>${t[1]} sold</b></div>`).join("")}</div>`:'<div class="empty">Best-selling products appear after your first sale.</div>';
  }
  ["from","to"].forEach(i=>$("#"+i).addEventListener("input",render));
  $("#clear").onclick=()=>{$("#from").value="";$("#to").value="";render()};
  form();render();
  if(new URLSearchParams(location.search).get("new")){const s=$("#sf");if(s)s.elements.qty.focus()}
};

/* profile */
P.profile=()=>{
  const msg=(t,c)=>{const m=$("#pmsg");m.textContent=t;m.className="msg "+c;m.hidden=!t};
  function draw(){
    $("#pav").innerHTML=av(user,"xl");
    $("#prm").hidden=!user.avatar;
    $("#pinfo").innerHTML=`<dt>Name</dt><dd>${esc(user.name)}</dd><dt>Business</dt><dd>${esc(user.business)}</dd><dt>Email</dt><dd>${esc(user.email)}</dd><dt>Phone</dt><dd>${esc(user.phone||"Not set")}</dd>`;
    sidebar();
  }
  $("#pfile").onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    if(!/^image\//.test(f.type)){msg("Choose an image file (JPG, PNG or WebP).","bad");return}
    if(f.size>8*1024*1024){msg("Choose an image smaller than 8 MB.","bad");return}
    try{const data=await squareImage(f,192);
      if(setAvatar(data)){msg("Profile picture updated.","ok");draw()}else msg("Could not save the picture. Allow site storage and try again.","bad")}
    catch(err){msg("That image could not be read. Try another file.","bad")}
    e.target.value="";
  };
  $("#prm").onclick=()=>{if(setAvatar(null)){msg("Profile picture removed.","ok");draw()}};
  draw();
};

/* marketplaces (placeholders: see js/marketplaces.js) */
P.marketplace=()=>{
  const MP=window.BunekoMarketplaces||{},KEY="buneko_mp_"+user.id;
  const cfg=()=>read(KEY,{});
  function render(){
    const c=cfg();
    $("#mps").innerHTML=Object.values(MP).map(m=>{
      const on=c[m.id]&&c[m.id].saved;
      return `<article class="card mp" data-id="${m.id}"><div class="head"><div class="lg" style="background:${m.color}" aria-hidden="true">${m.ini}</div><div><h3 style="margin:0">${esc(m.name)}</h3><span class="pill ${on?"low":"out"}">${on?"Saved, sync not live":"Not connected"}</span></div></div>
      <p class="muted">${esc(m.blurb)}</p>
      <form novalidate>${m.fields.map(f=>`<label>${esc(f.label)}<input name="${f.k}" value="${esc((c[m.id]||{})[f.k]||"")}" autocomplete="off"></label>`).join("")}
      <div class="row"><button class="btn sm" type="submit">${on?"Update details":"Save details"}</button><button class="btn sm sec" type="button" data-sync>Sync products and orders</button>${on?'<button class="btn sm danger" type="button" data-off>Disconnect</button>':""}</div></form>
      <p class="msg" hidden role="status"></p><p class="note2">${m.note}</p></article>`}).join("");
  }
  $("#mps").addEventListener("submit",e=>{
    e.preventDefault();const card=e.target.closest(".mp"),id=card.dataset.id,c=cfg();
    c[id]={saved:true};MP[id].fields.forEach(f=>c[id][f.k]=e.target.elements[f.k].value.trim());
    write(KEY,c);render();
  });
  $("#mps").addEventListener("click",async e=>{
    const card=e.target.closest(".mp");if(!card)return;const id=card.dataset.id,m=MP[id],box=$(".msg",card);
    if(e.target.matches("[data-off]")){const c=cfg();delete c[id];write(KEY,c);render()}
    if(e.target.matches("[data-sync]")){
      box.hidden=false;box.className="msg ok";box.textContent="Syncing…";
      try{const r=await m.fetchOrders(cfg()[id]||{});box.textContent="Fetched "+r.length+" orders."}
      catch(err){box.className="msg bad";box.textContent=err.message}
    }
  });
  render();
};

/* business ideas (public page: works before signup) */
P.ideas=()=>{
  const B=window.BunekoIdeas,KEY="buneko_ideas",f=$("#ideaForm");
  if(user)$("#topnav").innerHTML='<a class="login" href="home.html">Back to home</a>';
  const opts=(id,name,list,type)=>$("#o-"+id).innerHTML=list.map(x=>`<label class="opt"><input type="${type}" name="${name}" value="${x[0]}"><span>${esc(x[1])}</span></label>`).join("");
  opts("interests","interests",B.INTERESTS,"checkbox");opts("skills","skills",B.SKILLS,"checkbox");opts("strengths","strengths",B.STRENGTHS,"checkbox");
  opts("work","work",B.WORK,"checkbox");opts("hours","hours",B.HOURS,"radio");opts("location","location",B.LOCATION,"radio");opts("team","team",B.TEAM,"radio");
  opts("exp","exp",B.EXP,"radio");opts("risk","risk",B.RISK,"radio");opts("speed","speed",B.SPEED,"radio");opts("goal","goal",B.GOAL,"radio");
  $("#o-cap").innerHTML=B.CAP_PRESETS.map(v=>`<button class="chip" type="button" data-cap="${v}">${B.rsf(v)}</button>`).join("");
  $("#o-cap").onclick=e=>{const b=e.target.closest("[data-cap]");if(b)$("#capital").value=b.dataset.cap};
  const DEFAULTS={hours:"15",location:"city",team:"solo",exp:"0",risk:"2",speed:"mid",goal:"side"};
  const vals=n=>$$(`input[name="${n}"]:checked`,f).map(i=>i.value);
  function apply(a){
    $$("input[type=checkbox],input[type=radio]",f).forEach(i=>i.checked=false);
    ["interests","skills","strengths","work"].forEach(n=>(a[n]||[]).forEach(v=>{const i=$(`input[name="${n}"][value="${v}"]`,f);if(i)i.checked=true}));
    Object.keys(DEFAULTS).forEach(n=>{const i=$(`input[name="${n}"][value="${a[n]!=null?a[n]:DEFAULTS[n]}"]`,f);if(i)i.checked=true});
    $("#capital").value=a.capital!=null?a.capital:"";
  }
  function collect(){return{interests:vals("interests"),skills:vals("skills"),strengths:vals("strengths"),work:vals("work"),
    capital:parseFloat($("#capital").value),hours:+vals("hours")[0],location:vals("location")[0],team:vals("team")[0],exp:+vals("exp")[0],risk:+vals("risk")[0],speed:vals("speed")[0],goal:vals("goal")[0]}}
  const li=a=>a.map(x=>`<li>${esc(x)}</li>`).join("");
  function show(res){
    const box=$("#results"),cta=user?'<a class="btn" href="home.html">Back to home</a>':'<a class="btn" href="signup.html">Create account</a>';
    if(!res.length){box.innerHTML='<div class="card empty" style="margin-top:24px"><b>No ideas fit these answers yet.</b><br>The lowest startup cost in our list is about '+B.rsf(Math.min(...B.IDEAS.map(i=>i.capMin)))+'. Try a higher starting amount, more weekly hours or a different place to work, then show ideas again.</div>';return}
    box.innerHTML=`<h2 style="margin:32px 0 6px">Your top ${res.length} ideas</h2><p class="sub">Best match first. Each score shows how well the idea fits your answers.</p>`+res.map(r=>{
      const i=r.idea,lb=B.label(r.score),pc=r.score>=75?"ok":r.score>=55?"low":"grey";
      return `<article class="card idea"><div class="ihead"><div class="ie" aria-hidden="true">${i.e}</div><div class="it"><h3>${esc(i.name)}</h3><span class="pill ${pc}">${lb}</span></div><div class="score"><b>${r.score}%</b><small>match</small></div></div>
      <p>${esc(i.blurb)}</p>
      <div class="facts"><div><small>Typical startup cost</small><b>${B.rsf(i.capMin)} to ${B.rsf(i.capMax)}</b></div><div><small>Time needed</small><b>About ${i.hours} hrs a week</b></div><div><small>First profit</small><b>${B.PROFIT[i.profit]}</b></div><div><small>Risk</small><b>${B.RISKL[i.risk]}</b></div></div>
      <div class="cols"><div><h4>Why it fits you</h4>${r.why.length?`<ul>${li(r.why)}</ul>`:'<p class="muted">It fits your money, time and situation. Add interests and skills for a closer match.</p>'}</div><div><h4>Keep in mind</h4><ul>${li(r.warn)}</ul></div></div>
      <h4>First steps</h4><ol>${li(i.steps)}</ol></article>`}).join("")+
      `<div class="card cta"><div><h3 style="margin-bottom:4px">Ready to start?</h3><p class="muted">${user?"Track your products, stock, sales and profit in Buneko.":"Create a free Buneko account to track your products, stock, sales and profit from day one."}</p></div>${cta}</div>`;
    box.scrollIntoView({behavior:"smooth"});
  }
  f.onsubmit=e=>{
    e.preventDefault();const a=collect(),err=$("#iderr");
    let m="";
    if(!(a.capital>=0))m="Enter how much you can invest to start. Use 0 if you have no money to invest yet.";
    else if(!a.interests.length&&!a.skills.length)m="Pick at least one interest or skill so we can match ideas to you.";
    err.textContent=m;err.hidden=!m;if(m){(a.capital>=0?$("#o-interests"):$("#capital")).scrollIntoView({block:"center"});return}
    write(KEY,a);show(B.recommend(a));
  };
  $("#reset").onclick=()=>{try{localStorage.removeItem(KEY)}catch(e){}apply({});$("#results").innerHTML="";$("#iderr").hidden=true;window.scrollTo({top:0,behavior:"smooth"})};
  apply(read(KEY,{}));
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