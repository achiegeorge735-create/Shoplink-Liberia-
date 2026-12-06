const $ = (s) => document.querySelector(s);
const money = (amount, currency) => currency === "LRD"
  ? `L$ ${Number(amount).toLocaleString("en-US")}`
  : `$ ${Number(amount).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;

const defaultShops = [
  {id:"s1",name:"Monrovia Fresh Mart",category:"Groceries",icon:"🥬",location:"Monrovia"},
  {id:"s2",name:"Capital Fashion",category:"Fashion",icon:"👕",location:"Paynesville"},
  {id:"s3",name:"Tech Corner",category:"Electronics",icon:"🎧",location:"Sinkor"},
  {id:"s4",name:"Home Essentials",category:"Home",icon:"🏠",location:"Gardnersville"}
];
const defaultProducts = [
  {id:"p1",shopId:"s1",name:"Fresh rice · 5kg",category:"Groceries",emoji:"🍚",priceLRD:1800,priceUSD:10.00},
  {id:"p2",shopId:"s1",name:"Cooking oil · 1L",category:"Groceries",emoji:"🫗",priceLRD:650,priceUSD:3.50},
  {id:"p3",shopId:"s1",name:"Fresh bananas",category:"Groceries",emoji:"🍌",priceLRD:350,priceUSD:2.00},
  {id:"p4",shopId:"s2",name:"Classic T-shirt",category:"Fashion",emoji:"👕",priceLRD:2200,priceUSD:12.00},
  {id:"p5",shopId:"s2",name:"Everyday sneakers",category:"Fashion",emoji:"👟",priceLRD:6500,priceUSD:35.00},
  {id:"p6",shopId:"s3",name:"Wireless headphones",category:"Electronics",emoji:"🎧",priceLRD:8500,priceUSD:45.00},
  {id:"p7",shopId:"s3",name:"Power bank",category:"Electronics",emoji:"🔋",priceLRD:5000,priceUSD:27.00},
  {id:"p8",shopId:"s4",name:"Table lamp",category:"Home",emoji:"💡",priceLRD:3200,priceUSD:17.00}
];

let db;
let state = {currency:"LRD",category:"All",query:"",shopFilter:null,cart:[]};
let shops = [], products = [];

function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("ShopLinkLiberia",1);
    request.onupgradeneeded=()=>{
      const d=request.result;
      d.createObjectStore("data");
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function getData(key){
  return new Promise((resolve,reject)=>{
    const r=db.transaction("data","readonly").objectStore("data").get(key);
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
function saveData(key,value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("data","readwrite");
    tx.objectStore("data").put(value,key);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
}
async function init(){
  try{
    db=await openDB();
    shops=await getData("shops") || defaultShops;
    products=await getData("products") || defaultProducts;
    state.cart=await getData("cart") || [];
    state.currency=await getData("currency") || "LRD";
    await saveData("shops",shops);await saveData("products",products);
  }catch(e){
    shops=defaultShops;products=defaultProducts;
    toast("Local storage unavailable in this browser.");
  }
  $("#currencyBtn").textContent=state.currency+" ▾";
  render();
  updateNetwork();
}
function persist(){
  if(!db)return;
  saveData("cart",state.cart);
  saveData("currency",state.currency);
  saveData("products",products);
  saveData("shops",shops);
}
function shopById(id){return shops.find(s=>s.id===id)||{name:"Local shop",icon:"🏪"}}
function renderShops(){
  const list=state.shopFilter?shops.filter(s=>s.id===state.shopFilter):shops;
  $("#shopList").innerHTML=list.map(s=>`<button class="shop-card" data-shop="${s.id}"><span class="shop-icon">${s.icon}</span><span><strong>${escapeHTML(s.name)}</strong><small>${escapeHTML(s.location||"Liberia")}</small></span></button>`).join("");
  $("#shopList").querySelectorAll("[data-shop]").forEach(b=>b.onclick=()=>{state.shopFilter=b.dataset.shop;renderProducts();toast("Showing products from "+shopById(state.shopFilter).name);});
}
function renderProducts(){
  let filtered=products.filter(p=>(state.category==="All"||p.category===state.category)&&(!state.shopFilter||p.shopId===state.shopFilter));
  if(state.query){
    const q=state.query.toLowerCase();
    filtered=filtered.filter(p=>(p.name+" "+p.category+" "+shopById(p.shopId).name).toLowerCase().includes(q));
  }
  $("#productHeading").textContent=state.shopFilter?shopById(state.shopFilter).name:state.category==="All"?"Popular products":state.category;
  $("#productCount").textContent=filtered.length+" items";
  $("#productGrid").innerHTML=filtered.map(p=>`<article class="product-card"><div class="product-art"><span class="tag">${escapeHTML(p.category)}</span>${p.emoji||"📦"}</div><div class="product-info"><small>${escapeHTML(shopById(p.shopId).name)}</small><h3>${escapeHTML(p.name)}</h3><div class="product-bottom"><span class="price">${money(state.currency==="LRD"?p.priceLRD:p.priceUSD,state.currency)}</span><button class="add-btn" data-add="${p.id}" aria-label="Add ${escapeHTML(p.name)} to cart">+</button></div></div></article>`).join("");
  $("#emptyState").classList.toggle("hidden",filtered.length!==0);
  $("#productGrid").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>addToCart(b.dataset.add));
}
function render(){
  renderShops();renderProducts();renderCartBadge();
}
function renderCartBadge(){
  $("#cartBadge").textContent=state.cart.reduce((n,i)=>n+i.qty,0);
}
function addToCart(id){
  const found=state.cart.find(i=>i.id===id);
  if(found)found.qty++;else state.cart.push({id,qty:1});
  persist();renderCartBadge();toast("Added to your cart");
}
function cartTotal(){
  return state.cart.reduce((sum,item)=>{
    const p=products.find(x=>x.id===item.id);return sum+(p?(state.currency==="LRD"?p.priceLRD:p.priceUSD)*item.qty:0);
  },0);
}
function showSheet(title,html){
  $("#sheetTitle").textContent=title;$("#sheetContent").innerHTML=html;$("#overlay").classList.remove("hidden");
}
function closeSheet(){$("#overlay").classList.add("hidden")}
function openCart(){
  if(!state.cart.length){showSheet("Your cart",'<p class="empty">Your cart is empty. Add a few products to get started.</p>');return;}
  const lines=state.cart.map(item=>{
    const p=products.find(x=>x.id===item.id);if(!p)return "";
    return `<div class="cart-line"><div class="cart-emoji">${p.emoji||"📦"}</div><div class="cart-line-info"><strong>${escapeHTML(p.name)}</strong><small>${money(state.currency==="LRD"?p.priceLRD:p.priceUSD,state.currency)} · ${escapeHTML(shopById(p.shopId).name)}</small></div><div class="qty"><button data-dec="${p.id}">−</button><b>${item.qty}</b><button data-inc="${p.id}">+</button></div></div>`;
  }).join("");
  showSheet("Your cart",`${lines}<div class="total-row"><span>Estimated total</span><span>${money(cartTotal(),state.currency)}</span></div><button class="full-btn" id="saveOrder">Save order on this phone</button><p class="muted-note">This saves a local order only. It does not send the order to a shop or make a Mobile Money payment while offline.</p>`);
  $("#sheetContent").querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>changeQty(b.dataset.inc,1));
  $("#sheetContent").querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>changeQty(b.dataset.dec,-1));
  $("#saveOrder").onclick=saveOrder;
}
function changeQty(id,delta){
  const item=state.cart.find(i=>i.id===id);if(!item)return;
  item.qty+=delta;if(item.qty<=0)state.cart=state.cart.filter(i=>i.id!==id);
  persist();renderCartBadge();openCart();
}
async function saveOrder(){
  const orders=await getData("orders")||[];
  orders.push({id:"SL-"+Date.now(),createdAt:new Date().toISOString(),currency:state.currency,items:state.cart.map(i=>({...i})),total:cartTotal(),status:"Saved on this device"});
  await saveData("orders",orders);state.cart=[];persist();renderCartBadge();
  showSheet("Order saved",'<div class="empty"><div style="font-size:42px">✓</div><strong>Your order is saved on this phone.</strong><p>It has not been sent to the shop. Connect to the internet in a future version to sync orders.</p></div><button class="full-btn" id="doneBtn">Done</button>');
  $("#doneBtn").onclick=closeSheet;
}
function openOwner(){
  showSheet("Shop owner · Add product",`
    <p class="muted-note">Demo mode: products are saved only on this device. Shop registration and shared listings come in a later version.</p>
    <label class="field"><span>Shop</span><select id="ownerShop">${shops.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join("")}</select></label>
    <label class="field"><span>Product name</span><input id="newName" placeholder="e.g. Bag of rice"></label>
    <label class="field"><span>Category</span><select id="newCategory"><option>Groceries</option><option>Fashion</option><option>Electronics</option><option>Home</option><option>Other</option></select></label>
    <label class="field"><span>LRD price</span><input id="newLRD" type="number" min="0" placeholder="Price in Liberian dollars"></label>
    <label class="field"><span>USD price</span><input id="newUSD" type="number" min="0" step="0.01" placeholder="Price in US dollars"></label>
    <label class="field"><span>Product emoji (optional)</span><input id="newEmoji" maxlength="4" placeholder="📦"></label>
    <button class="full-btn" id="saveProduct">Save product on this phone</button>`);
  $("#saveProduct").onclick=async()=>{
    const name=$("#newName").value.trim(),lrd=Number($("#newLRD").value),usd=Number($("#newUSD").value);
    if(!name||lrd<=0||usd<=0){toast("Enter a name and both prices.");return;}
    products.unshift({id:"local-"+Date.now(),shopId:$("#ownerShop").value,name,category:$("#newCategory").value,priceLRD:lrd,priceUSD:usd,emoji:$("#newEmoji").value.trim()||"📦"});
    await saveData("products",products);closeSheet();state.category="All";state.shopFilter=null;render();toast("Product saved on this phone");
  };
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let toastTimer;
function toast(message){const t=$("#toast");t.textContent=message;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2100);}
function updateNetwork(){
  const online=navigator.onLine;
  $("#networkStatus").textContent=online?"Internet connected":"You are offline";
  $(".status-dot").style.background=online?"#24a35a":"#e9a23b";
}
$("#currencyBtn").onclick=()=>{state.currency=state.currency==="LRD"?"USD":"LRD";$("#currencyBtn").textContent=state.currency+" ▾";persist();renderProducts();toast("Prices shown in "+state.currency);};
$("#searchInput").oninput=e=>{state.query=e.target.value;state.shopFilter=null;renderProducts();};
$("#clearSearch").onclick=()=>{$("#searchInput").value="";state.query="";renderProducts();};
$("#categories").querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{
  state.category=b.dataset.category;state.shopFilter=null;
  $("#categories").querySelectorAll(".category").forEach(x=>x.classList.toggle("active",x===b));renderProducts();
});
$("#showAllShops").onclick=()=>{state.shopFilter=null;renderShops();renderProducts();toast("Showing all shops");};
$("#openOwner").onclick=openOwner;
$("#closeSheet").onclick=closeSheet;
$("#overlay").onclick=e=>{if(e.target.id==="overlay")closeSheet();};
document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===b));
  if(b.dataset.tab==="cart")openCart();
  if(b.dataset.tab==="owner")openOwner();
  if(b.dataset.tab==="shops"){state.shopFilter=null;renderShops();renderProducts();toast("Browse the shops above");}
  if(b.dataset.tab==="home"){state.shopFilter=null;state.category="All";render();window.scrollTo({top:0,behavior:"smooth"});}
});
window.addEventListener("online",updateNetwork);window.addEventListener("offline",updateNetwork);
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
init();
