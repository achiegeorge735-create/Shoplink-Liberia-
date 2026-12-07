const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=(n,c)=>c==="LRD"?`L$ ${Number(n||0).toLocaleString()}`:`$ ${Number(n||0).toFixed(2)}`;
const cfg=window.SHOPLINK_CONFIG||{};let db,session=null,profile=null,shops=[],products=[],cart=JSON.parse(localStorage.slcart||"[]"),currency=localStorage.slcurrency||"LRD",category="All",query="",shopFilter=null;
const shop=id=>shops.find(s=>s.id===id)||{name:"Shop",location:"Liberia"};
function toast(m){let t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function show(title,html){$("#sheetTitle").textContent=title;$("#sheet").innerHTML=html;$("#overlay").classList.remove("hidden")}
function close(){ $("#overlay").classList.add("hidden") }
function saveCart(){localStorage.slcart=JSON.stringify(cart);$("#badge").textContent=cart.reduce((n,x)=>n+x.qty,0)}
function render(){let sl=shopFilter?shops.filter(s=>s.id===shopFilter):shops;$("#shops").innerHTML=sl.length?sl.map(s=>`<button class="shop" data-shop="${s.id}">🏪 <span><b>${esc(s.name)}</b><small>${esc(s.location)} · ${esc(s.category)}</small></span></button>`).join(""):"<p>No active shops yet.</p>";$("#shops").querySelectorAll("[data-shop]").forEach(b=>b.onclick=()=>{shopFilter=b.dataset.shop;drawProducts()});drawProducts();saveCart()}
function drawProducts(){let a=products.filter(p=>(category==="All"||p.category===category)&&(!shopFilter||p.shop_id===shopFilter));if(query)a=a.filter(p=>(p.name+" "+p.category+" "+shop(p.shop_id).name).toLowerCase().includes(query));$("#productTitle").textContent=shopFilter?shop(shopFilter).name:(category==="All"?"Popular products":category);$("#count").textContent=a.length+" items";$("#products").innerHTML=a.map(p=>`<article class="product"><div class="art">${esc(p.emoji||"📦")}<small>${esc(p.category)}</small></div><div class="pinfo"><small>${esc(shop(p.shop_id).name)}</small><h3>${esc(p.name)}</h3><div class="pfoot"><b>${money(currency==="LRD"?p.price_lrd:p.price_usd,currency)}</b><button data-add="${p.id}">+</button></div></div></article>`).join("");$("#empty").classList.toggle("hidden",a.length>0);$("#products").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{let x=cart.find(i=>i.id===b.dataset.add);x?x.qty++:cart.push({id:b.dataset.add,qty:1});saveCart();toast("Added to cart")})}
async function refresh(){if(!navigator.onLine){try{({shops=[],products=[]}=JSON.parse(localStorage.slcache||"{}"))}catch{}render();return}let [s,p]=await Promise.all([db.from("shops").select("id,name,category,location,is_active").eq("is_active",true),db.from("products").select("id,shop_id,name,category,emoji,price_lrd,price_usd,is_available").eq("is_available",true)]);if(!s.error)shops=s.data||[];if(!p.error)products=p.data||[];localStorage.slcache=JSON.stringify({shops,products});render()}
async function profileLoad(){profile=null;if(session){let r=await db.from("profiles").select("*").eq("id",session.user.id).maybeSingle();profile=r.data}$("#account").textContent=session?(profile?.full_name?.split(" ")[0]||"Account"):"Sign in"}
function auth(){show("ShopLink account",`<div class="tabs"><button id="signinTab">Sign in</button><button id="signupTab">Create account</button></div><div id="authFields"></div>`);let mode="in";function draw(){$("#authFields").innerHTML=(mode==="up"?`<label class="field">Full name<input id="fullName"></label><label class="field">Phone<input id="phone"></label>`:"")+`<label class="field">Email<input id="email" type="email"></label><label class="field">Password<input id="password" type="password"></label><button class="full" id="go">${mode==="up"?"Create account":"Sign in"}</button>`;$("#go").onclick=async()=>{let email=$("#email").value.trim(),password=$("#password").value,r=mode==="up"?await db.auth.signUp({email,password,options:{data:{full_name:$("#fullName").value,phone:$("#phone").value}}}):await db.auth.signInWithPassword({email,password});if(r.error)return toast(r.error.message);if(mode==="up"&&!r.data.session)return show("Confirm email","Account created. Confirm your email, then sign in.");session=r.data.session;await profileLoad();close();toast("Welcome to ShopLink")}}$("#signinTab").onclick=()=>{mode="in";draw()};$("#signupTab").onclick=()=>{mode="up";draw()};draw()}

function checkout(){
if(!session)return auth();
if(!navigator.onLine)return toast("Internet is required to send orders");

show("Delivery details",`
<label class="field">Full name<input id="custName" value="${esc(profile?.full_name||"")}"></label>
<label class="field">Phone<input id="custPhone" value="${esc(profile?.phone||"")}"></label>
<label class="field">Delivery address<input id="address"></label>

<label class="field">Payment method
<select id="paymentMethod">
<option value="">Choose payment method</option>
<option value="Orange Money">Orange Money</option>
<option value="Lonestar MTN Mobile Money">Lonestar MTN Mobile Money</option>
<option value="Cash on Delivery">Cash on Delivery</option>
</select>
</label>

<div id="paymentInfo" class="muted"></div>
<label class="field">Transaction ID (Mobile Money only)<input id="paymentReference" placeholder="Enter transaction ID"></label>
<label class="field">Notes<textarea id="notes"></textarea></label>
<button class="full" id="send">Place order</button>
<p class="muted">Mobile Money payments are subject to manual verification.</p>
`);

$("#paymentMethod").onchange=()=>{
let method=$("#paymentMethod").value;
let info="";
if(method==="Orange Money")info="Send payment to Orange Money: 0770036404";
if(method==="Lonestar MTN Mobile Money")info="Send payment to Lonestar MTN: 0888956350";
if(method==="Cash on Delivery")info="Pay when your order is delivered.";
$("#paymentInfo").textContent=info;
};

$("#send").onclick=async()=>{
let name=$("#custName").value.trim();
let phone=$("#custPhone").value.trim();
let method=$("#paymentMethod").value;
let reference=$("#paymentReference").value.trim();

if(!name||!phone)return toast("Name and phone are required");
if(!method)return toast("Please choose a payment method");
if(method!=="Cash on Delivery"&&!reference)return toast("Enter your transaction ID");

let paymentNote="\nPayment method: "+method;
if(reference)paymentNote+="\nTransaction ID: "+reference;
paymentNote+="\nPayment status: Pending manual verification";

let groups={};
cart.forEach(i=>{
let p=products.find(x=>x.id===i.id);
if(p)(groups[p.shop_id]??=[]).push({product_id:p.id,quantity:i.qty});
});

for(let [sid,items] of Object.entries(groups)){
let r=await db.rpc("shoplink_place_order",{
p_shop_id:sid,
p_customer_name:name,
p_customer_phone:phone,
p_delivery_address:$("#address").value,
p_notes:$("#notes").value+paymentNote,
p_currency:currency,
p_items:items
});
if(r.error)return toast(r.error.message);
}

cart=[];
saveCart();
show("Order placed","<p>Your order has been sent to the shop. Mobile Money payments still need manual verification.</p>");
};
}
if(!session)return auth();if(!navigator.onLine)return toast("Internet is required to send orders");show("Delivery details",`<label class="field">Full name<input id="custName" value="${esc(profile?.full_name||"")}"></label><label class="field">Phone<input id="custPhone" value="${esc(profile?.phone||"")}"></label><label class="field">Delivery address<input id="address"></label><label class="field">Notes<textarea id="notes"></textarea></label><button class="full" id="send">Place order</button><p class="muted">Mobile Money is not enabled yet. Payment is arranged directly with the shop.</p>`);$("#send").onclick=async()=>{let name=$("#custName").value.trim(),phone=$("#custPhone").value.trim();if(!name||!phone)return toast("Name and phone are required");let groups={};cart.forEach(i=>{let p=products.find(x=>x.id===i.id);if(p)(groups[p.shop_id]??=[]).push({product_id:p.id,quantity:i.qty})});for(let [sid,items] of Object.entries(groups)){let r=await db.rpc("shoplink_place_order",{p_shop_id:sid,p_customer_name:name,p_customer_phone:phone,p_delivery_address:$("#address").value,p_notes:$("#notes").value,p_currency:currency,p_items:items});if(r.error)return toast(r.error.message)}cart=[];saveCart();show("Order placed","<p>Your order has been sent to the shop. Check My orders for status updates.</p>")}}
function cartView(){let a=cart.map(i=>({i,p:products.find(p=>p.id===i.id)})).filter(x=>x.p);if(!a.length)return show("Your cart","<p>Your cart is empty.</p>");let total=a.reduce((n,x)=>n+(currency==="LRD"?x.p.price_lrd:x.p.price_usd)*x.i.qty,0);show("Your cart",a.map(x=>`<div class="cartline"><b>${esc(x.p.name)} × ${x.i.qty}</b><small>${esc(shop(x.p.shop_id).name)}</small></div>`).join("")+`<div class="total">Total <b>${money(total,currency)}</b></div><button class="full" id="checkout">Continue to checkout</button>`);$("#checkout").onclick=checkout}
async function orderHistory(){if(!session)return auth();let r=await db.from("orders").select("id,shop_id,total,currency,status,created_at").eq("customer_id",session.user.id).order("created_at",{ascending:false});if(r.error)return toast(r.error.message);show("My orders",r.data.length?r.data.map(o=>`<div class="order"><b>${esc(shop(o.shop_id).name)}</b><small>${money(o.total,o.currency)} · ${esc(o.status)} · ${new Date(o.created_at).toLocaleString()}</small></div>`).join(""):"<p>No orders yet.</p>")}
async function applySeller(){if(!session)return auth();show("Seller application",`<label class="field">Your name<input id="an" value="${esc(profile?.full_name||"")}"></label><label class="field">Shop name<input id="as"></label><label class="field">Category<input id="ac"></label><label class="field">Location<input id="al"></label><label class="field">Phone<input id="ap" value="${esc(profile?.phone||"")}"></label><label class="field">Message<textarea id="am"></textarea></label><button class="full" id="submit">Submit application</button><p class="muted">Administrator approval is required before seller tools are enabled.</p>`);$("#submit").onclick=async()=>{let row={user_id:session.user.id,applicant_name:$("#an").value.trim(),shop_name:$("#as").value.trim(),shop_category:$("#ac").value.trim(),shop_location:$("#al").value.trim(),phone:$("#ap").value.trim(),message:$("#am").value.trim()||null};if(Object.values(row).slice(1,6).some(x=>!x))return toast("Complete required fields");let r=await db.from("owner_applications").insert(row);if(r.error)return toast(r.error.message);show("Application submitted","Thank you. Your seller application is awaiting review.")}}
async function seller(){if(!session)return auth();if(profile?.role!=="shop_owner"){let r=await db.from("owner_applications").select("shop_name,status").eq("user_id",session.user.id);show("Seller centre",`<p>Your account needs administrator approval for seller access.</p>${(r.data||[]).map(x=>`<div class="order">${esc(x.shop_name)} — ${esc(x.status)}</div>`).join("")}<button class="full" id="applyNow">Apply as seller</button>`);$("#applyNow").onclick=applySeller;return}let r=await db.from("shops").select("*").eq("owner_id",session.user.id);show("Seller dashboard",(r.data||[]).map(s=>`<div class="order"><b>${esc(s.name)}</b><small>${esc(s.location)}</small><button data-manage="${s.id}">Manage products</button></div>`).join("")+`<button class="full" id="newShop">Create shop</button>`);$("#newShop").onclick=createShop;$("#sheet").querySelectorAll("[data-manage]").forEach(b=>b.onclick=()=>manageShop(b.dataset.manage))}
function createShop(){show("Create shop",`<label class="field">Name<input id="sn"></label><label class="field">Category<input id="sc"></label><label class="field">Location<input id="sl"></label><label class="field">Description<textarea id="sd"></textarea></label><button class="full" id="save">Create shop</button>`);$("#save").onclick=async()=>{let r=await db.from("shops").insert({owner_id:session.user.id,name:$("#sn").value,category:$("#sc").value,location:$("#sl").value,description:$("#sd").value});if(r.error)return toast(r.error.message);await refresh();seller()}}
async function manageShop(id){let r=await db.from("products").select("*").eq("shop_id",id);show("Products",(r.data||[]).map(p=>`<div class="order">${esc(p.name)} · ${money(p.price_lrd,"LRD")}</div>`).join("")+`<button class="full" id="add">Add product</button>`);$("#add").onclick=()=>addProduct(id)}
function addProduct(id){show("Add product",`<label class="field">Name<input id="pn"></label><label class="field">Category<input id="pc"></label><label class="field">Description<textarea id="pd"></textarea></label><label class="field">Emoji<input id="pe" value="📦"></label><label class="field">LRD price<input id="pl" type="number"></label><label class="field">USD price<input id="pu" type="number" step=".01"></label><button class="full" id="publish">Publish</button>`);$("#publish").onclick=async()=>{let r=await db.from("products").insert({shop_id:id,name:$("#pn").value,category:$("#pc").value,description:$("#pd").value,emoji:$("#pe").value,price_lrd:Number($("#pl").value),price_usd:Number($("#pu").value),is_available:true});if(r.error)return toast(r.error.message);await refresh();manageShop(id)}}
$("#currency").onclick=()=>{currency=currency==="LRD"?"USD":"LRD";localStorage.slcurrency=currency;$("#currency").textContent=currency;drawProducts()};$("#account").onclick=()=>{if(!session){auth();return}show("Account",`<p>${esc(profile?.full_name||session.user.email)}</p><button class="full" id="logout">Sign out</button>`);$("#logout").onclick=async()=>{await db.auth.signOut();session=null;profile=null;close();$("#account").textContent="Sign in"}};$("#search").oninput=e=>{query=e.target.value.toLowerCase();shopFilter=null;drawProducts()};$("#clear").onclick=()=>{$("#search").value="";query="";drawProducts()};$("#categories").querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{category=b.dataset.cat;shopFilter=null;$("#categories").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));drawProducts()});$("#apply").onclick=applySeller;$("#close").onclick=close;$("#overlay").onclick=e=>{if(e.target.id==="overlay")close()};document.querySelectorAll("nav [data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("active",x===b));if(b.dataset.tab==="cart")cartView();if(b.dataset.tab==="orders")orderHistory();if(b.dataset.tab==="seller")seller();if(b.dataset.tab==="home"){shopFilter=null;render()}});
async function start(){saveCart();$("#currency").textContent=currency;if(!window.supabase){toast("Supabase library did not load");return}db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);let r=await db.auth.getSession();session=r.data.session;await profileLoad();await refresh();$("#account").textContent=session?(profile?.full_name?.split(" ")[0]||"Account"):"Sign in";db.auth.onAuthStateChange(async(_e,s)=>{session=s;await profileLoad()});if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{})}
$("#network").textContent=navigator.onLine?"Internet connected":"Offline";window.addEventListener("online",()=>{ $("#network").textContent="Internet connected";refresh()});window.addEventListener("offline",()=>$("#network").textContent="Offline — saved catalogue");start();async function adminDashboard(){
  if(!session || profile?.role !== "admin"){
    return toast("Administrator access only");
  }

  let r = await db.from("owner_applications")
    .select("id,applicant_name,shop_name,shop_category,shop_location,phone,message,status,created_at")
    .order("created_at",{ascending:false});

  if(r.error) return toast(r.error.message);

  let rows = r.data || [];

  show("ShopLink Admin", rows.length ? rows.map(a => `
    <div class="order">
      <b>${esc(a.shop_name)}</b>
      <small>${esc(a.applicant_name)} · ${esc(a.shop_category)} · ${esc(a.shop_location)}</small>
      <small>Phone: ${esc(a.phone)} · Status: <b>${esc(a.status)}</b></small>
      ${a.message ? `<p>${esc(a.message)}</p>` : ""}
      ${a.status === "Pending" ? `
        <div class="tabs">
          <button data-approve="${a.id}">Approve</button>
          <button data-decline="${a.id}">Decline</button>
        </div>` : ""}
    </div>`).join("") : "<p>No shop applications yet.</p>");

  $("#sheet").querySelectorAll("[data-approve]").forEach(b => {
    b.onclick = () => reviewApplication(b.dataset.approve,"Approved");
  });

  $("#sheet").querySelectorAll("[data-decline]").forEach(b => {
    b.onclick = () => reviewApplication(b.dataset.decline,"Declined");
  });
}

async function reviewApplication(id,decision){
  if(profile?.role !== "admin") return toast("Administrator access only");

  let r = await db.rpc("shoplink_review_owner_application",{
    p_application_id:id,
    p_decision:decision
  });

  if(r.error) return toast(r.error.message);

  toast("Application " + decision.toLowerCase());
  adminDashboard();
}

$("#account").addEventListener("click",()=>{
  setTimeout(()=>{
    if(session && profile?.role === "admin" && !$("#adminOpen")){
      let btn = document.createElement("button");
      btn.id = "adminOpen";
      btn.className = "full";
      btn.textContent = "Administrator dashboard";
      btn.onclick = adminDashboard;
      $("#sheet").prepend(btn);
    }
  },100);
});

// Open a shop from Available Shops
async function openShop(id){
  let r = await db.from("shops").select("*").eq("id",id).single();
  if(r.error) return toast(r.error.message);

  let s = r.data;
  let own = !!session &&
    ["admin","shop_owner"].includes(profile?.role) &&
    s.owner_id === session.user.id;

  let p = await db.from("products").select("*").eq("shop_id",id);

  if(p.error) return toast(p.error.message);

  show(s.name, `
    <p>${esc(s.category)} · ${esc(s.location)}</p>
    <p>${esc(s.description || "")}</p>
    ${own ? '<button class="full" id="shopAddProduct">Add Product</button>' : ""}
    ${(p.data || []).length ? p.data.map(x => `
      <div class="order">
        <b>${esc(x.name)}</b>
        <small>${money(x.price_lrd,"LRD")} · ${money(x.price_usd,"USD")}</small>
      </div>`).join("") : "<p>No products listed yet.</p>"}
  `);

  if(own){
    $("#shopAddProduct").onclick = () => addProduct(id);
  }
}

// Show the Add Product option when the owner opens their shop
function render(){
  $("#shops").innerHTML = shops.length
    ? shops.map(s => `
      <button class="shop" data-shop="${s.id}">
        🏪 <span><b>${esc(s.name)}</b>
        <small>${esc(s.location)} · ${esc(s.category)}</small></span>
      </button>`).join("")
    : "<p>No active shops yet.</p>";

  $("#shops").querySelectorAll("[data-shop]").forEach(b => {
    b.onclick = () => openShop(b.dataset.shop);
  });

  drawProducts();
  saveCart();
}

// Allow administrators who own shops to manage them
async function seller(){
  if(!session) return auth();

  if(!["admin","shop_owner"].includes(profile?.role)){
    return applySeller();
  }

  let r = await db.from("shops").select("*")
    .eq("owner_id",session.user.id);

  if(r.error) return toast(r.error.message);

  show("My Shops",
    (r.data || []).map(s => `
      <div class="order">
        <b>${esc(s.name)}</b>
        <small>${esc(s.location)}</small>
        <button data-manage="${s.id}">Manage products</button>
      </div>`).join("")
    + '<button class="full" id="newShop">Create shop</button>'
  );

  $("#newShop").onclick = createShop;

  $("#sheet").querySelectorAll("[data-manage]").forEach(b => {
    b.onclick = () => manageShop(b.dataset.manage);
  });
}

// Customer order history with item details and cancellation
async function orderHistory(){
  if(!session) return auth();

  let r = await db.from("orders")
    .select("id,shop_id,total,currency,status,created_at,order_items(product_name,quantity,line_total)")
    .eq("customer_id",session.user.id)
    .order("created_at",{ascending:false});

  if(r.error) return toast(r.error.message);

  show("My Orders", (r.data || []).length
    ? r.data.map(o => `
      <div class="order">
        <b>${esc(shop(o.shop_id).name)}</b>
        <small>${money(o.total,o.currency)} · ${esc(o.status)}</small>
        <small>${new Date(o.created_at).toLocaleString()}</small>
        ${(o.order_items || []).map(i => `
          <p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>
        `).join("")}
        ${o.status === "Pending"
          ? `<button data-cancel="${o.id}">Cancel Order</button>`
          : ""}
      </div>`).join("")
    : "<p>No orders yet.</p>"
  );

  $("#sheet").querySelectorAll("[data-cancel]").forEach(b => {
    b.onclick = () => cancelCustomerOrder(b.dataset.cancel);
  });
}

async function cancelCustomerOrder(id){
  if(!confirm("Cancel this pending order?")) return;

  let r = await db.rpc("shoplink_cancel_order",{
    p_order_id:id
  });

  if(r.error) return toast(r.error.message);

  toast("Order cancelled");
  orderHistory();
}

// SHOPLINK PRODUCT PHOTO UPLOAD AND DISPLAY

async function refresh(){
  if(!navigator.onLine){
    try {
      ({shops=[],products=[]}=JSON.parse(localStorage.slcache||"{}"));
    } catch(e){}
    render();
    return;
  }

  const [s,p] = await Promise.all([
    db.from("shops").select("id,name,category,location,is_active").eq("is_active",true),
    db.from("products").select("id,shop_id,name,category,emoji,image_url,price_lrd,price_usd,is_available").eq("is_available",true)
  ]);

  if(s.error) return toast(s.error.message);
  if(p.error) return toast(p.error.message);

  shops=s.data||[];
  products=p.data||[];
  localStorage.slcache=JSON.stringify({shops,products});
  render();
}

function drawProducts(){
  let a=products.filter(p=>
    (category==="All"||p.category===category) &&
    (!shopFilter||p.shop_id===shopFilter)
  );

  if(query) a=a.filter(p=>
    (p.name+" "+p.category+" "+shop(p.shop_id).name)
      .toLowerCase().includes(query)
  );

  $("#productTitle").textContent=shopFilter?shop(shopFilter).name:
    (category==="All"?"Popular products":category);
  $("#count").textContent=a.length+" items";

  $("#products").innerHTML=a.map(p=>`
    <article class="product">
      <div class="art">
        ${p.image_url
          ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" style="width:100%;height:100%;object-fit:cover">`
          : esc(p.emoji||"📦")}
        <small>${esc(p.category)}</small>
      </div>
      <div class="pinfo">
        <small>${esc(shop(p.shop_id).name)}</small>
        <h3>${esc(p.name)}</h3>
        <div class="pfoot">
          <b>${money(currency==="LRD"?p.price_lrd:p.price_usd,currency)}</b>
          <button data-add="${p.id}">+</button>
        </div>
      </div>
    </article>
  `).join("");

  $("#empty").classList.toggle("hidden",a.length>0);

  $("#products").querySelectorAll("[data-add]").forEach(b=>{
    b.onclick=()=>{
      let x=cart.find(i=>i.id===b.dataset.add);
      x?x.qty++:cart.push({id:b.dataset.add,qty:1});
      saveCart();
      toast("Added to cart");
    };
  });
}

function addProduct(id){
  show("Add product",`
    <label class="field">Product name
      <input id="pn">
    </label>
    <label class="field">Category
      <input id="pc">
    </label>
    <label class="field">Description
      <textarea id="pd"></textarea>
    </label>
    <label class="field">Product photo
      <input id="productPhoto" type="file" accept="image/jpeg,image/png,image/webp">
    </label>
    <small>Choose a photo from your phone. Maximum 5 MB.</small>
    <label class="field">Price in LRD
      <input id="pl" type="number">
    </label>
    <label class="field">Price in USD
      <input id="pu" type="number" step=".01">
    </label>
    <button class="full" id="publish">Publish product</button>
  `);

  $("#publish").onclick=async()=>{
    const name=$("#pn").value.trim();
    const cat=$("#pc").value.trim();
    const photo=$("#productPhoto").files[0];

    if(!name||!cat) return toast("Enter product name and category");
    if(photo&&photo.size>5*1024*1024)
      return toast("Photo must be 5 MB or smaller");

    let image_url=null;

    if(photo){
      const ext=photo.type==="image/png"?"png":
        photo.type==="image/webp"?"webp":"jpg";

      const path=id+"/"+Date.now()+"."+ext;

      const upload=await db.storage
        .from("product-images")
        .upload(path,photo,{
          cacheControl:"3600",
          contentType:photo.type,
          upsert:false
        });

      if(upload.error)
        return toast("Photo upload failed: "+upload.error.message);

      image_url=db.storage
        .from("product-images")
        .getPublicUrl(path).data.publicUrl;
    }

    const r=await db.from("products").insert({
      shop_id:id,
      name:name,
      category:cat,
      description:$("#pd").value,
      emoji:"📦",
      image_url:image_url,
      price_lrd:Number($("#pl").value||0),
      price_usd:Number($("#pu").value||0),
      is_available:true
    });

    if(r.error) return toast(r.error.message);

    await refresh();
    manageShop(id);
    toast("Product published successfully");
  };
}

// SHOP OWNER ORDER DASHBOARD

async function sellerOrders(shopId){
  if(!session) return auth();

  const shopResult = await db.from("shops")
    .select("id,name")
    .eq("id",shopId)
    .eq("owner_id",session.user.id)
    .maybeSingle();

  if(shopResult.error) return toast(shopResult.error.message);
  if(!shopResult.data) return toast("You are not authorized to view these orders.");

  const r = await db.from("orders")
    .select("id,customer_name,customer_phone,delivery_address,notes,total,currency,status,created_at,order_items(product_name,quantity,unit_price,line_total)")
    .eq("shop_id",shopId)
    .order("created_at",{ascending:false});

  if(r.error) return toast(r.error.message);

  const rows = r.data || [];

  show(shopResult.data.name + " Orders", rows.length
    ? rows.map(o => `
      <div class="order">
        <b>Order #${esc(o.id.slice(0,8))}</b>
        <small>${new Date(o.created_at).toLocaleString()}</small>
        <p><b>Customer:</b> ${esc(o.customer_name)}</p>
        <p><b>Phone:</b> ${esc(o.customer_phone)}</p>
        <p><b>Delivery:</b> ${esc(o.delivery_address || "Not provided")}</p>
        ${o.notes ? `<p><b>Notes:</b> ${esc(o.notes)}</p>` : ""}
        <hr>
        ${(o.order_items || []).map(i => `
          <p>${esc(i.product_name)} × ${i.quantity} — ${money(i.line_total,o.currency)}</p>
        `).join("")}
        <p><b>Total: ${money(o.total,o.currency)}</b></p>
        <p><b>Status: ${esc(o.status)}</b></p>
        ${o.status === "Pending" ? `
          <button data-order="${o.id}" data-status="Accepted">Accept Order</button>
          <button data-order="${o.id}" data-status="Cancelled">Reject Order</button>
        ` : ""}
        ${o.status === "Accepted" ? `
          <button data-order="${o.id}" data-status="Preparing">Start Preparing</button>
        ` : ""}
        ${o.status === "Preparing" ? `
          <button data-order="${o.id}" data-status="Ready">Mark Ready</button>
        ` : ""}
        ${o.status === "Ready" ? `
          <button data-order="${o.id}" data-status="Completed">Complete Order</button>
        ` : ""}
      </div>
    `).join("")
    : "<p>No orders received yet.</p>"
  );

  document.querySelectorAll("[data-order]").forEach(b => {
    b.onclick = () => updateSellerOrderStatus(
      b.dataset.order,
      b.dataset.status,
      shopId
    );
  });
}

async function updateSellerOrderStatus(orderId,status,shopId){
  if(!confirm("Change order status to " + status + "?")) return;

  const r = await db.rpc("shoplink_update_order_status",{
    p_order_id:orderId,
    p_status:status
  });

  if(r.error) return toast(r.error.message);

  toast("Order status updated");
  sellerOrders(shopId);
}

// UPDATED SELLER DASHBOARD

async function seller(){
  if(!session) return auth();

  if(!["admin","shop_owner"].includes(profile?.role)){
    return applySeller();
  }

  const r = await db.from("shops")
    .select("*")
    .eq("owner_id",session.user.id);

  if(r.error) return toast(r.error.message);

  const rows = r.data || [];

  show("My Shops",
    (rows.length ? rows.map(s => `
      <div class="order">
        <b>${esc(s.name)}</b>
        <small>${esc(s.location)}</small>
        <button data-manage="${s.id}">Manage Products</button>
        <button data-orders="${s.id}">View Orders</button>
      </div>
    `).join("") : "<p>You have not created a shop yet.</p>")
    + '<button class="full" id="newShop">Create Shop</button>'
  );

  $("#newShop").onclick = createShop;

  document.querySelectorAll("[data-manage]").forEach(b => {
    b.onclick = () => manageShop(b.dataset.manage);
  });

  document.querySelectorAll("[data-orders]").forEach(b => {
    b.onclick = () => sellerOrders(b.dataset.orders);
  });
    }

