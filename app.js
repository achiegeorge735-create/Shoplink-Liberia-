/* ShopLink Liberia - cleaned application script */
const $ = (s, root=document) => root.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = (n, c) => c === "LRD" ? `L$ ${Number(n || 0).toLocaleString()}` : `$ ${Number(n || 0).toFixed(2)}`;
const cfg = window.SHOPLINK_CONFIG || {};
let db, session=null, profile=null, shops=[], products=[];
let cart = [];
try { cart = JSON.parse(localStorage.slcart || "[]"); if (!Array.isArray(cart)) cart=[]; } catch (_) { cart=[]; }
let currency = localStorage.slcurrency || "LRD";
let category="All", query="", shopFilter=null, orderChannel=null, knownOwnerShopIds=[];
const shop = id => shops.find(s => s.id === id) || {name:"Shop", location:"Liberia"};

function toast(message){ const t=$("#toast"); if(!t) return; t.textContent=message; t.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>t.classList.remove("show"),2800); }
function show(title, html){ $("#sheetTitle").textContent=title; $("#sheet").innerHTML=html; $("#overlay").classList.remove("hidden"); }
function close(){ $("#overlay").classList.add("hidden"); }
function saveCart(){ localStorage.slcart=JSON.stringify(cart); $("#badge").textContent=cart.reduce((n,x)=>n+Number(x.qty||0),0); }
function safeText(value){ return String(value ?? "").trim(); }

function render(){
  const visible=shopFilter ? shops.filter(s=>s.id===shopFilter) : shops;
  $("#shops").innerHTML=visible.length ? visible.map(s=>`<button class="shop" data-shop="${esc(s.id)}">🏪 <span><b>${esc(s.name)}</b><small>${esc(s.location)} · ${esc(s.category)}</small></span></button>`).join("") : "<p>No active shops yet.</p>";
  $("#shops").querySelectorAll("[data-shop]").forEach(b=>b.onclick=()=>{shopFilter=b.dataset.shop;drawProducts();});
  drawProducts(); saveCart();
}
function drawProducts(){
  let rows=products.filter(p=>(category==="All"||p.category===category)&&(!shopFilter||p.shop_id===shopFilter));
  if(query) rows=rows.filter(p=>(p.name+" "+p.category+" "+shop(p.shop_id).name).toLowerCase().includes(query));
  $("#productTitle").textContent=shopFilter?shop(shopFilter).name:(category==="All"?"Popular products":category);
  $("#count").textContent=rows.length+" items";
  $("#products").innerHTML=rows.map(p=>`<article class="product"><div class="art">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" style="width:100%;height:100%;object-fit:cover">`:esc(p.emoji||"📦")}<small>${esc(p.category)}</small></div><div class="pinfo"><small>${esc(shop(p.shop_id).name)}</small><h3>${esc(p.name)}</h3><div class="pfoot"><b>${money(currency==="LRD"?p.price_lrd:p.price_usd,currency)}</b><button data-add="${esc(p.id)}">+</button></div></div></article>`).join("");
  $("#empty").classList.toggle("hidden",rows.length>0);
  $("#products").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const item=cart.find(x=>x.id===b.dataset.add); if(item)item.qty++; else cart.push({id:b.dataset.add,qty:1}); saveCart();toast("Added to cart");});
}

async function refresh(){
  if(!navigator.onLine){try{const cache=JSON.parse(localStorage.slcache||"{}");shops=cache.shops||[];products=cache.products||[];}catch(_){}render();return;}
  const [s,p]=await Promise.all([
    db.from("shops").select("id,name,category,location,is_active,owner_id").eq("is_active",true),
    db.from("products").select("id,shop_id,name,category,emoji,image_url,price_lrd,price_usd,is_available").eq("is_available",true)
  ]);
  if(s.error){toast("Could not load shops: "+s.error.message);return;}
  if(p.error){toast("Could not load products: "+p.error.message);return;}
  shops=s.data||[];products=p.data||[];localStorage.slcache=JSON.stringify({shops,products});render();
}
async function profileLoad(){
  profile=null;
  if(session){const r=await db.from("profiles").select("*").eq("id",session.user.id).maybeSingle();if(!r.error)profile=r.data;}
  $("#account").textContent=session?(profile?.full_name?.split(" ")[0]||"Account"):"Sign in";
}
function auth(){
  show("ShopLink account",`<div class="tabs"><button id="signinTab">Sign in</button><button id="signupTab">Create account</button></div><div id="authFields"></div>`);
  let mode="in";
  function draw(){
    $("#authFields").innerHTML=(mode==="up"?`<label class="field">Full name<input id="fullName" autocomplete="name"></label><label class="field">Phone<input id="phone" type="tel" autocomplete="tel"></label>`:"")+`<label class="field">Email<input id="email" type="email" autocomplete="email"></label><label class="field">Password<input id="password" type="password" autocomplete="current-password"></label><button class="full" id="go">${mode==="up"?"Create account":"Sign in"}</button>`;
    $("#go").onclick=async()=>{
      const email=$("#email").value.trim(),password=$("#password").value;
      if(!email||!password)return toast("Enter your email and password");
      if(mode==="up"&&!safeText($("#fullName").value))return toast("Enter your full name");
      const result=mode==="up"?await db.auth.signUp({email,password,options:{data:{full_name:safeText($("#fullName").value),phone:safeText($("#phone").value)}}}):await db.auth.signInWithPassword({email,password});
      if(result.error)return toast(result.error.message);
      if(mode==="up"&&!result.data.session){show("Confirm your email","<p>Your account was created. Confirm your email, then return here to sign in.</p>");return;}
      session=result.data.session;await profileLoad();close();await refresh();toast("Welcome to ShopLink");
    };
  }
  $("#signinTab").onclick=()=>{mode="in";draw();};$("#signupTab").onclick=()=>{mode="up";draw();};draw();
}

function cartView(){
  const rows=cart.map(i=>({item:i,product:products.find(p=>p.id===i.id)})).filter(x=>x.product);
  if(!rows.length){show("Your cart","<p>Your cart is empty.</p>");return;}
  const total=rows.reduce((n,x)=>n+(currency==="LRD"?Number(x.product.price_lrd):Number(x.product.price_usd))*x.item.qty,0);
  show("Your cart",rows.map(x=>`<div class="cartline"><b>${esc(x.product.name)} × ${x.item.qty}</b><small>${esc(shop(x.product.shop_id).name)}</small></div>`).join("")+`<div class="total">Total <b>${money(total,currency)}</b></div><button class="full" id="checkout">Continue to checkout</button>`);
  $("#checkout").onclick=checkout;
}
function checkout(){
  if(!session){auth();return;}
  if(!navigator.onLine){toast("Internet is required to send orders");return;}
  const rows=cart.map(i=>({item:i,product:products.find(p=>p.id===i.id)})).filter(x=>x.product);
  if(!rows.length){show("Your cart","<p>Your cart is empty or the products are no longer available.</p>");return;}
  show("Delivery and payment",`
    <label class="field">Full name<input id="custName" value="${esc(profile?.full_name||"")}" autocomplete="name"></label>
    <label class="field">Phone number<input id="custPhone" type="tel" value="${esc(profile?.phone||"")}" autocomplete="tel"></label>
    <label class="field">Delivery address<input id="address" placeholder="Community, street, landmark"></label>
    <label class="field">Payment method<select id="paymentMethod"><option value="">Choose payment method</option><option value="Orange Money">Orange Money</option><option value="Lonestar MTN Mobile Money">Lonestar MTN Mobile Money</option><option value="Cash on Delivery">Cash on Delivery</option></select></label>
    <div id="paymentInfo" class="muted">Choose how you want to pay.</div>
    <label class="field" id="referenceField">Mobile Money transaction ID<input id="paymentReference" placeholder="Enter transaction ID"></label>
    <label class="field">Order notes<textarea id="notes" placeholder="Any delivery instructions"></textarea></label>
    <button class="full" id="send">Place order</button>
    <p class="muted">Mobile Money transfers are not processed inside this app. Send payment to the number shown, then enter your transaction ID. The shop owner must verify it manually.</p>`);
  $("#referenceField").classList.add("hidden");
  $("#paymentMethod").onchange=()=>{
    const method=$("#paymentMethod").value;let info="Choose how you want to pay.";
    if(method==="Orange Money")info="Send Orange Money to 0770036404. Enter the transaction ID below.";
    if(method==="Lonestar MTN Mobile Money")info="Send Lonestar MTN Mobile Money to 0888956350. Enter the transaction ID below.";
    if(method==="Cash on Delivery")info="Pay the shop owner when your order is delivered.";
    $("#paymentInfo").textContent=info;$("#referenceField").classList.toggle("hidden",!method||method==="Cash on Delivery");
  };
  $("#send").onclick=async()=>{
    const btn=$("#send");if(btn.disabled)return;
    const name=safeText($("#custName").value),phone=safeText($("#custPhone").value),address=safeText($("#address").value),method=$("#paymentMethod").value,reference=safeText($("#paymentReference")?.value);
    if(!name||!phone||!address)return toast("Enter your name, phone number, and delivery address");
    if(!method)return toast("Choose a payment method");
    if(method!=="Cash on Delivery"&&!reference)return toast("Enter your Mobile Money transaction ID");
    const groups={};rows.forEach(x=>{(groups[x.product.shop_id]??=[]).push({product_id:x.product.id,quantity:x.item.qty});});
    let paymentNote=`Payment method: ${method}`;
    if(method==="Orange Money")paymentNote+="\nPayment number: 0770036404";
    if(method==="Lonestar MTN Mobile Money")paymentNote+="\nPayment number: 0888956350";
    if(reference)paymentNote+=`\nTransaction ID: ${reference}`;
    paymentNote+=method==="Cash on Delivery"?"\nPayment status: Cash due on delivery":"\nPayment status: Pending manual verification";
    btn.disabled=true;btn.textContent="Sending order…";
    for(const [shopId,items] of Object.entries(groups)){
      const result=await db.rpc("shoplink_place_order",{p_shop_id:shopId,p_customer_name:name,p_customer_phone:phone,p_delivery_address:address,p_notes:[safeText($("#notes").value),paymentNote].filter(Boolean).join("\n\n"),p_currency:currency,p_items:items});
      if(result.error){btn.disabled=false;btn.textContent="Place order";toast("Order could not be sent: "+result.error.message);return;}
    }
    cart=[];saveCart();show("Order placed",`<p>Your order has been sent to ${Object.keys(groups).length} shop(s).</p><p>${method==="Cash on Delivery"?"Payment is due when the order is delivered.":"Your Mobile Money payment is awaiting manual verification by the shop."}</p><button class="full" id="viewOrders">View my orders</button>`);$("#viewOrders").onclick=orderHistory;
  };
}

async function orderHistory(){
  if(!session){auth();return;}
  const r=await db.from("orders").select("id,shop_id,total,currency,status,created_at,order_items(product_name,quantity,line_total)").eq("customer_id",session.user.id).order("created_at",{ascending:false});
  if(r.error){toast(r.error.message);return;}
  const rows=r.data||[];
  show("My Orders",rows.length?rows.map(o=>`<div class="order"><b>${esc(shop(o.shop_id).name)}</b><small>${money(o.total,o.currency)} · ${esc(o.status)} · ${new Date(o.created_at).toLocaleString()}</small>${(o.order_items||[]).map(i=>`<p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>`).join("")}</div>`).join(""):"<p>No orders yet.</p>");
}
async function applySeller(){
  if(!session){auth();return;}
  show("Seller application",`<label class="field">Your name<input id="an" value="${esc(profile?.full_name||"")}"></label><label class="field">Shop name<input id="as"></label><label class="field">Category<input id="ac"></label><label class="field">Location<input id="al"></label><label class="field">Phone<input id="ap" value="${esc(profile?.phone||"")}"></label><label class="field">Message<textarea id="am"></textarea></label><button class="full" id="submit">Submit application</button><p class="muted">Administrator approval is required before seller tools are enabled.</p>`);
  $("#submit").onclick=async()=>{const row={user_id:session.user.id,applicant_name:safeText($("#an").value),shop_name:safeText($("#as").value),shop_category:safeText($("#ac").value),shop_location:safeText($("#al").value),phone:safeText($("#ap").value),message:safeText($("#am").value)||null};if(!row.applicant_name||!row.shop_name||!row.shop_category||!row.shop_location||!row.phone)return toast("Complete all required fields");const r=await db.from("owner_applications").insert(row);if(r.error)return toast(r.error.message);show("Application submitted","<p>Thank you. Your seller application is awaiting administrator review.</p>");};
}
async function createShop(){
  show("Create shop",`<label class="field">Shop name<input id="sn"></label><label class="field">Category<input id="sc"></label><label class="field">Location<input id="sl"></label><label class="field">Description<textarea id="sd"></textarea></label><button class="full" id="saveShop">Create shop</button>`);
  $("#saveShop").onclick=async()=>{const name=safeText($("#sn").value),cat=safeText($("#sc").value),loc=safeText($("#sl").value);if(!name||!cat||!loc)return toast("Enter shop name, category, and location");const r=await db.from("shops").insert({owner_id:session.user.id,name,category:cat,location:loc,description:safeText($("#sd").value),is_active:true});if(r.error)return toast(r.error.message);await refresh();seller();};
}
async function manageShop(id){
  const r=await db.from("products").select("*").eq("shop_id",id).order("created_at",{ascending:false});if(r.error)return toast(r.error.message);
  show("Manage Products",(r.data||[]).map(p=>`<div class="order"><b>${esc(p.name)}</b><small>${money(p.price_lrd,"LRD")} · ${money(p.price_usd,"USD")} · ${p.is_available?"Available":"Unavailable"}</small></div>`).join("")+`<button class="full" id="addProduct">Add product</button><button class="full" id="backSeller">Back to seller centre</button>`);
  $("#addProduct").onclick=()=>addProduct(id);$("#backSeller").onclick=seller;
}
function addProduct(id){
  show("Add product",`<label class="field">Product name<input id="pn"></label><label class="field">Category<input id="pc"></label><label class="field">Description<textarea id="pd"></textarea></label><label class="field">Product photo<input id="productPhoto" type="file" accept="image/jpeg,image/png,image/webp"></label><small class="muted">Optional. Maximum 5 MB.</small><label class="field">Price in LRD<input id="pl" type="number" min="0"></label><label class="field">Price in USD<input id="pu" type="number" min="0" step="0.01"></label><button class="full" id="publish">Publish product</button>`);
  $("#publish").onclick=async()=>{
    const name=safeText($("#pn").value),cat=safeText($("#pc").value),photo=$("#productPhoto").files[0];if(!name||!cat)return toast("Enter product name and category");if(photo&&photo.size>5*1024*1024)return toast("Photo must be 5 MB or smaller");
    let image_url=null;if(photo){const ext=photo.type==="image/png"?"png":photo.type==="image/webp"?"webp":"jpg",path=id+"/"+Date.now()+"."+ext;const up=await db.storage.from("product-images").upload(path,photo,{cacheControl:"3600",contentType:photo.type,upsert:false});if(up.error)return toast("Photo upload failed: "+up.error.message);image_url=db.storage.from("product-images").getPublicUrl(path).data.publicUrl;}
    const r=await db.from("products").insert({shop_id:id,name,category:cat,description:safeText($("#pd").value),emoji:"📦",image_url,price_lrd:Number($("#pl").value||0),price_usd:Number($("#pu").value||0),is_available:true});if(r.error)return toast(r.error.message);await refresh();manageShop(id);toast("Product published");
  };
}
async function sellerOrders(shopId){
  if(!session){auth();return;}
  const own=await db.from("shops").select("id,name").eq("id",shopId).eq("owner_id",session.user.id).maybeSingle();if(own.error)return toast(own.error.message);if(!own.data)return toast("You are not authorized to view these orders.");
  const r=await db.from("orders").select("id,customer_name,customer_phone,delivery_address,notes,total,currency,status,created_at,order_items(product_name,quantity,line_total)").eq("shop_id",shopId).order("created_at",{ascending:false});if(r.error)return toast(r.error.message);
  const rows=r.data||[];
  const cr=await db.from("shoplink_commissions").select("order_id,gross_amount,commission_rate,commission_amount,currency,status").eq("shop_id",shopId);if(cr.error)return toast("Could not load commission details: "+cr.error.message);
  const commissions=Object.fromEntries((cr.data||[]).map(c=>[c.order_id,c]));
  const totals={};(cr.data||[]).forEach(c=>{const k=c.currency;totals[k]??={gross:0,fee:0,net:0};totals[k].gross+=Number(c.gross_amount||0);totals[k].fee+=Number(c.commission_amount||0);totals[k].net+=Number(c.gross_amount||0)-Number(c.commission_amount||0);});
  const summary=Object.entries(totals).map(([c,v])=>`<p><b>${c} sales:</b> ${money(v.gross,c)} · <b>5% commission:</b> ${money(v.fee,c)} · <b>Seller share (95%):</b> ${money(v.net,c)}</p>`).join("");
  const cards=rows.map(o=>{const c=commissions[o.id];return `<div class="order"><b>Order #${esc(o.id.slice(0,8))}</b><small>${new Date(o.created_at).toLocaleString()}</small><p><b>Customer:</b> ${esc(o.customer_name)}</p><p><b>Phone:</b> ${esc(o.customer_phone)}</p><p><b>Delivery:</b> ${esc(o.delivery_address||"Not provided")}</p>${o.notes?`<p><b>Payment / notes:</b><br>${esc(o.notes).replace(/\n/g,"<br>")}</p>`:""}${(o.order_items||[]).map(i=>`<p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>`).join("")}<p><b>Order total:</b> ${money(o.total,o.currency)}</p>${c?`<p><b>ShopLink commission (5%):</b> ${money(c.commission_amount,c.currency)}</p><p><b>Seller share (95%):</b> ${money(Number(c.gross_amount)-Number(c.commission_amount),c.currency)}</p>`:""}<p><b>Status:</b> ${esc(o.status)}</p>${o.status==="Pending"?`<button data-order="${esc(o.id)}" data-status="Accepted">Accept</button> <button data-order="${esc(o.id)}" data-status="Cancelled">Reject</button>`:""}${o.status==="Accepted"?`<button data-order="${esc(o.id)}" data-status="Preparing">Start preparing</button>`:""}${o.status==="Preparing"?`<button data-order="${esc(o.id)}" data-status="Ready">Mark ready</button>`:""}${o.status==="Ready"?`<button data-order="${esc(o.id)}" data-status="Completed">Complete order</button>`:""}</div>`;}).join("");
  show(own.data.name+" — Orders",`<button class="full" id="enableAlerts">Enable order alerts</button><div class="order"><b>Commission summary</b>${summary||"<p>No commission records yet.</p>"}</div>`+(cards||"<p>No orders received yet.</p>"));
  $("#enableAlerts").onclick=enableNotifications;
  $("#sheet").querySelectorAll("[data-order]").forEach(b=>b.onclick=()=>updateSellerOrderStatus(b.dataset.order,b.dataset.status,shopId));
}
async function updateSellerOrderStatus(orderId,status,shopId){const r=await db.rpc("shoplink_update_order_status",{p_order_id:orderId,p_status:status});if(r.error)return toast(r.error.message);toast("Order status updated");sellerOrders(shopId);}
async function seller(){
  if(!session){auth();return;}
  if(!["admin","shop_owner"].includes(profile?.role)){applySeller();return;}
  const r=await db.from("shops").select("id,name,location").eq("owner_id",session.user.id);if(r.error)return toast(r.error.message);
  const rows=r.data||[];knownOwnerShopIds=rows.map(s=>s.id);subscribeOwnerOrders();
  show("Seller Centre",(rows.length?rows.map(s=>`<div class="order"><b>${esc(s.name)}</b><small>${esc(s.location)}</small><button data-manage="${esc(s.id)}">Manage products</button> <button data-orders="${esc(s.id)}">View orders <span class="pending-count" data-pending="${esc(s.id)}"></span></button></div>`).join(""):"<p>You have not created a shop yet.</p>")+`<button class="full" id="newShop">Create shop</button><button class="full" id="enableAlerts">Enable order notifications</button>`);
  $("#newShop").onclick=createShop;$("#enableAlerts").onclick=enableNotifications;
  $("#sheet").querySelectorAll("[data-manage]").forEach(b=>b.onclick=()=>manageShop(b.dataset.manage));$("#sheet").querySelectorAll("[data-orders]").forEach(b=>b.onclick=()=>sellerOrders(b.dataset.orders));
  updatePendingCounts();
}
async function enableNotifications(){
  if(!("Notification" in window)){toast("This browser does not support notifications");return;}
  const permission=await Notification.requestPermission();if(permission==="granted")toast("Order notifications enabled while ShopLink is running");else toast("Notifications were not allowed");
}
function notifyNewOrder(order){
  const message=`New order from ${order.customer_name||"a customer"}`;toast(message);
  if("Notification" in window&&Notification.permission==="granted"&&document.visibilityState!=="visible"){
    const n=new Notification("ShopLink — New order",{body:message,tag:"shoplink-order-"+order.id});n.onclick=()=>{window.focus();sellerOrders(order.shop_id);};
  }
}
function subscribeOwnerOrders(){
  if(!db||!knownOwnerShopIds.length)return;
  if(orderChannel){db.removeChannel(orderChannel);orderChannel=null;}
  orderChannel=db.channel("shop-owner-orders-"+session.user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"orders"},payload=>{
    const order=payload.new;if(order&&knownOwnerShopIds.includes(order.shop_id)){notifyNewOrder(order);updatePendingCounts();}
  }).subscribe();
}
async function updatePendingCounts(){
  if(!session||!knownOwnerShopIds.length)return;
  const r=await db.from("orders").select("shop_id").in("shop_id",knownOwnerShopIds).eq("status","Pending");if(r.error)return;
  const counts={};(r.data||[]).forEach(o=>counts[o.shop_id]=(counts[o.shop_id]||0)+1);
  document.querySelectorAll("[data-pending]").forEach(el=>{const n=counts[el.dataset.pending]||0;el.textContent=n?`(${n} pending)`:"";});
}
async function adminDashboard(){
  if(!session||profile?.role!=="admin"){toast("Administrator access only");return;}
  const [r,sr,cr]=await Promise.all([
    db.from("owner_applications").select("id,applicant_name,shop_name,shop_category,shop_location,phone,message,status,created_at").order("created_at",{ascending:false}),
    db.rpc("shoplink_admin_commission_summary"),
    db.from("shoplink_commissions").select("order_id,shop_id,currency,gross_amount,commission_rate,commission_amount,status,created_at").order("created_at",{ascending:false}).limit(15)
  ]);
  if(r.error)return toast(r.error.message);if(sr.error)return toast("Could not load commission totals: "+sr.error.message);if(cr.error)return toast("Could not load recent commission records: "+cr.error.message);
  const rows=r.data||[],totals=sr.data||[],comm=cr.data||[];
  const commissionSummary=totals.map(c=>`<p><b>${esc(c.currency)}</b> — Gross sales: ${money(c.gross_sales,c.currency)} · ShopLink 5%: ${money(c.commission_earned,c.currency)} · Seller share (95%): ${money(c.seller_share,c.currency)} · Orders: ${c.order_count}</p>`).join("");
  const recent=comm.map(c=>`<p>Order ${esc(c.order_id.slice(0,8))} · ${money(c.gross_amount,c.currency)} · Fee ${money(c.commission_amount,c.currency)} · ${esc(c.status)}</p>`).join("");
  show("ShopLink Admin",`<div class="order"><b>Commission calculator — 5%</b>${commissionSummary||"<p>No commission earnings recorded yet.</p>"}<small>Lifetime totals across all commission records. Latest 15 orders:</small>${recent||"<p>No commission records yet.</p>"}</div>`+(rows.length?rows.map(a=>`<div class="order"><b>${esc(a.shop_name)}</b><small>${esc(a.applicant_name)} · ${esc(a.shop_category)} · ${esc(a.shop_location)}</small><small>Phone: ${esc(a.phone)} · Status: ${esc(a.status)}</small>${a.message?`<p>${esc(a.message)}</p>`:""}${a.status==="Pending"?`<button data-approve="${esc(a.id)}">Approve</button> <button data-decline="${esc(a.id)}">Decline</button>`:""}</div>`).join(""):"<p>No applications yet.</p>"));
  $("#sheet").querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>reviewApplication(b.dataset.approve,"Approved"));$("#sheet").querySelectorAll("[data-decline]").forEach(b=>b.onclick=()=>reviewApplication(b.dataset.decline,"Declined"));
}
async function reviewApplication(id,decision){if(profile?.role!=="admin")return toast("Administrator access only");const r=await db.rpc("shoplink_review_owner_application",{p_application_id:id,p_decision:decision});if(r.error)return toast(r.error.message);toast("Application "+decision.toLowerCase());adminDashboard();}
function accountView(){
  if(!session){auth();return;}
  show("Account",`<p>${esc(profile?.full_name||session.user.email)}</p><p class="muted">${esc(session.user.email)}</p><button class="full" id="myAccountOrders">My orders</button>${profile?.role==="admin"?`<button class="full" id="adminOpen">Administrator dashboard</button>`:""}<button class="full" id="logout">Sign out</button>`);
  $("#myAccountOrders").onclick=orderHistory;if($("#adminOpen"))$("#adminOpen").onclick=adminDashboard;
  $("#logout").onclick=async()=>{if(orderChannel){await db.removeChannel(orderChannel);orderChannel=null;}await db.auth.signOut();session=null;profile=null;knownOwnerShopIds=[];close();$("#account").textContent="Sign in";toast("Signed out");};
}

function bindStaticControls(){
  $("#currency").onclick=()=>{currency=currency==="LRD"?"USD":"LRD";localStorage.slcurrency=currency;$("#currency").textContent=currency;drawProducts();};
  $("#account").onclick=accountView;
  $("#search").oninput=e=>{query=e.target.value.toLowerCase();shopFilter=null;drawProducts();};
  $("#clear").onclick=()=>{$("#search").value="";query="";drawProducts();};
  $("#categories").querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{category=b.dataset.cat;shopFilter=null;$("#categories").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));drawProducts();});
  $("#apply").onclick=applySeller;$("#close").onclick=close;$("#overlay").onclick=e=>{if(e.target.id==="overlay")close();};
  document.querySelectorAll("nav [data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("active",x===b));if(b.dataset.tab==="cart")cartView();if(b.dataset.tab==="orders")orderHistory();if(b.dataset.tab==="seller")seller();if(b.dataset.tab==="home"){shopFilter=null;render();}});
}
async function start(){
  bindStaticControls();saveCart();$("#currency").textContent=currency;
  if(!window.supabase){$("#network").textContent="Connection unavailable";toast("ShopLink could not load its connection library. Check your internet and reload.");return;}
  db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  $("#network").textContent=navigator.onLine?"Connecting…":"Offline";
  const r=await db.auth.getSession();if(r.error)toast(r.error.message);session=r.data?.session||null;await profileLoad();await refresh();
  db.auth.onAuthStateChange((_event,newSession)=>{session=newSession;setTimeout(async()=>{await profileLoad();if(session)await refresh();},0);});
  if("serviceWorker" in navigator&&location.protocol.startsWith("http")){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
  $("#network").textContent=navigator.onLine?"Internet connected":"Offline — saved catalogue";
}
window.addEventListener("online",()=>{$("#network").textContent="Internet connected";refresh();});
window.addEventListener("offline",()=>{$("#network").textContent="Offline — saved catalogue";});
start().catch(error=>{console.error(error);toast("ShopLink could not start: "+(error.message||error));});// SHOPLINK PAYMENT VERIFICATION UPDATE

async function orderHistory(){
  if(!session){auth();return;}
  const r=await db.from("orders")
    .select("id,shop_id,total,currency,status,created_at,payment_method,payment_reference,payment_status,order_items(product_name,quantity,line_total)")
    .eq("customer_id",session.user.id)
    .order("created_at",{ascending:false});
  if(r.error)return toast(r.error.message);
  const rows=r.data||[];
  show("My Orders",rows.length?rows.map(o=>`
    <div class="order">
      <b>${esc(shop(o.shop_id).name)}</b>
      <small>${money(o.total,o.currency)} · ${esc(o.status)}</small>
      <p>Payment method: ${esc(o.payment_method||"Not recorded")}</p>
      <p>Payment status: ${esc(o.payment_status||"Not recorded")}</p>
      ${o.payment_reference?`<p>Transaction ID: ${esc(o.payment_reference)}</p>`:""}
      ${(o.order_items||[]).map(i=>`<p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>`).join("")}
    </div>`).join(""):"<p>No orders yet.</p>");
}

async function sellerOrders(shopId){
  if(!session){auth();return;}
  const own=await db.from("shops").select("id,name")
    .eq("id",shopId).eq("owner_id",session.user.id).maybeSingle();
  if(own.error)return toast(own.error.message);
  if(!own.data)return toast("You are not authorized to view these orders.");

  const r=await db.from("orders")
    .select("id,customer_name,customer_phone,delivery_address,notes,total,currency,status,created_at,payment_method,payment_reference,payment_status,order_items(product_name,quantity,line_total)")
    .eq("shop_id",shopId).order("created_at",{ascending:false});
  if(r.error)return toast(r.error.message);

  const cr=await db.from("shoplink_commissions")
    .select("order_id,gross_amount,commission_amount,currency")
    .eq("shop_id",shopId);
  if(cr.error)return toast(cr.error.message);

  const commissions=Object.fromEntries((cr.data||[]).map(c=>[c.order_id,c]));
  const cards=(r.data||[]).map(o=>{
    const c=commissions[o.id];
    return `<div class="order">
      <b>Order #${esc(o.id.slice(0,8))}</b>
      <small>${new Date(o.created_at).toLocaleString()}</small>
      <p>Customer: ${esc(o.customer_name)}</p>
      <p>Phone: ${esc(o.customer_phone)}</p>
      <p>Delivery: ${esc(o.delivery_address||"Not provided")}</p>
      <p>Payment method: ${esc(o.payment_method||"Not recorded")}</p>
      <p>Transaction ID: ${esc(o.payment_reference||"Not provided")}</p>
      <p>Payment status: ${esc(o.payment_status||"Not recorded")}</p>
      ${(o.order_items||[]).map(i=>`<p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>`).join("")}
      <p>Order total: ${money(o.total,o.currency)}</p>
      ${c?`<p>ShopLink commission (5%): ${money(c.commission_amount,c.currency)}</p><p>Seller share (95%): ${money(Number(c.gross_amount)-Number(c.commission_amount),c.currency)}</p>`:""}
      <p>Order status: ${esc(o.status)}</p>
      ${o.payment_status==="pending_verification"?`<button data-verify="${esc(o.id)}">Verify payment — Mark as Paid</button>`:""}
      ${o.status==="Pending"?`<button data-order="${esc(o.id)}" data-status="Accepted">Accept</button> <button data-order="${esc(o.id)}" data-status="Cancelled">Reject</button>`:""}
      ${o.status==="Accepted"?`<button data-order="${esc(o.id)}" data-status="Preparing">Start preparing</button>`:""}
      ${o.status==="Preparing"?`<button data-order="${esc(o.id)}" data-status="Ready">Mark ready</button>`:""}
      ${o.status==="Ready"?`<button data-order="${esc(o.id)}" data-status="Completed">Complete order</button>`:""}
    </div>`;
  }).join("");

  show(own.data.name+" — Orders",
    `<p class="muted">Only mark a mobile money payment as paid after checking that the money was actually received.</p>`+
    (cards||"<p>No orders received yet.</p>"));

  $("#sheet").querySelectorAll("[data-verify]").forEach(b=>{
    b.onclick=()=>verifySellerPayment(b.dataset.verify,shopId);
  });
  $("#sheet").querySelectorAll("[data-order]").forEach(b=>{
    b.onclick=()=>updateSellerOrderStatus(b.dataset.order,b.dataset.status,shopId);
  });
}

async function verifySellerPayment(orderId,shopId){
  if(!confirm("Have you checked your mobile money account and confirmed receipt of this payment?"))return;
  const r=await db.rpc("shoplink_verify_order_payment",{p_order_id:orderId});
  if(r.error)return toast(r.error.message);
  toast("Payment marked as paid");
  sellerOrders(shopId);
                     }
