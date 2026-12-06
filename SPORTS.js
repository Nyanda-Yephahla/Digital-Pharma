/* =========================================================
   SPORTS.js - product data, grid render, filters, search, sort, basket
   The basket is stored in localStorage under "dischemCart", so it is
   shared with Hommie.html and the other category pages.
   ========================================================= */

const PRODUCTS = [
  { id:"s1", name:"Whey Protein Vanilla 1kg", price:449.99, cat:"proteins", tag:"BEST SELLER", icon:"fa-dumbbell" },
  { id:"s2", name:"Whey Protein Chocolate 2kg", price:799.99, cat:"proteins", tag:"VALUE", icon:"fa-dumbbell" },
  { id:"s3", name:"Plant Protein Powder 900g", price:399.99, cat:"proteins", tag:"VEGAN", icon:"fa-leaf" },
  { id:"s4", name:"Protein Bars Box of 12", price:299.99, cat:"proteins", tag:"SNACK", icon:"fa-cookie-bite" },
  { id:"s5", name:"Creatine Monohydrate 300g", price:249.99, cat:"supplements", tag:"STRENGTH", icon:"fa-bolt" },
  { id:"s6", name:"BCAA Recovery Powder 400g", price:279.99, cat:"supplements", tag:"RECOVERY", icon:"fa-flask" },
  { id:"s7", name:"Pre-Workout Energy 300g", price:299.99, cat:"supplements", tag:"ENERGY", icon:"fa-fire" },
  { id:"s8", name:"Magnesium Muscle Relief 60s", price:129.99, cat:"supplements", tag:"RECOVERY", icon:"fa-capsules" },
  { id:"s9", name:"Resistance Bands Set of 5", price:189.99, cat:"gears", tag:"TRAINING", icon:"fa-person-running" },
  { id:"s10", name:"Yoga Mat 6mm", price:229.99, cat:"gears", tag:"COMFORT", icon:"fa-person-praying" },
  { id:"s11", name:"Skipping Rope Speed", price:89.99, cat:"gears", tag:"CARDIO", icon:"fa-stopwatch" },
  { id:"s12", name:"Gym Shaker Bottle 700ml", price:69.99, cat:"gears", tag:"ESSENTIAL", icon:"fa-bottle-water" },
  { id:"s13", name:"Electrolyte Sports Drink 500ml", price:24.99, cat:"drinks", tag:"HYDRATE", icon:"fa-glass-water" },
  { id:"s14", name:"Isotonic Energy Drink 6 Pack", price:119.99, cat:"drinks", tag:"VALUE", icon:"fa-bottle-droplet" },
  { id:"s15", name:"Coconut Water 1L", price:39.99, cat:"drinks", tag:"NATURAL", icon:"fa-glass-water" },
  { id:"s16", name:"Hydration Tablets Tube 20s", price:74.99, cat:"drinks", tag:"TRAVEL", icon:"fa-tablets" }
];

const CART_KEY = "dischemCart";
const FREE_DELIVERY_AT = 500;   // rand value for the free-delivery progress bar; set to 0 to hide it

let currentCategory = "all";
let searchTerm = "";
let sortMode = "featured";
const qtyState = {};            // selected quantity per product before adding to the basket

/* ---------------- HELPERS ---------------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const money = n => "R" + Number(n || 0).toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

function el(tag, className, text){
  const node = document.createElement(tag);
  if(className) node.className = className;
  if(text !== undefined) node.textContent = text;
  return node;
}

const toastEl = $("#toast");
let toastTimer;
function toast(message){
  if(!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

/* ---------------- CART HELPERS ---------------- */
let memoryCart = [];

function getCart(){
  try{
    const c = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(c) ? c : [];
  }catch(e){
    return memoryCart;
  }
}

function saveCart(cart){
  memoryCart = cart;
  try{ localStorage.setItem(CART_KEY, JSON.stringify(cart)); }catch(e){ /* storage unavailable */ }
  renderCart();
}

const qtyOf = item => Number(item.qty) || 1;

function addToCart(product, qty){
  const cart = getCart();
  const existing = cart.find(item => item.id === product.id);
  if(existing){
    existing.qty = qtyOf(existing) + qty;
  }else{
    cart.push({ id:product.id, name:product.name, price:product.price, qty:qty, type:"product" });
  }
  saveCart(cart);
}

function changeQty(id, delta){
  const cart = getCart();
  const item = cart.find(c => c.id === id);
  if(!item) return;
  item.qty = Math.max(1, qtyOf(item) + delta);
  saveCart(cart);
}

function removeFromCart(id){
  saveCart(getCart().filter(item => item.id !== id));
}

function cartCount(){
  return getCart().reduce((sum, item) => sum + qtyOf(item), 0);
}

function cartSubtotal(){
  return getCart().reduce((sum, item) => sum + (item.price ? item.price * qtyOf(item) : 0), 0);
}

function renderCart(){
  const cartItemsEl = $("#cartItems");
  const cartCountEl = $("#cartCount");
  const cart = getCart();
  const count = cartCount();
  const subtotal = cartSubtotal();

  const changed = cartCountEl.textContent !== String(count);
  cartCountEl.textContent = count;
  if(changed && !reduceMotion){
    cartCountEl.classList.remove("bump");
    void cartCountEl.offsetWidth;
    cartCountEl.classList.add("bump");
  }
  $("#subtotalAmount").textContent = money(subtotal);

  const meter = $("#deliveryMeter");
  if(FREE_DELIVERY_AT > 0 && cart.length){
    meter.hidden = false;
    const left = FREE_DELIVERY_AT - subtotal;
    $("#deliveryText").textContent = left > 0 ? "Add " + money(left) + " more for free delivery" : "You qualify for free delivery";
    $("#deliveryBar").style.width = Math.min(100, (subtotal / FREE_DELIVERY_AT) * 100) + "%";
  }else{
    meter.hidden = true;
  }
  $("#clearCartBtn").hidden = cart.length === 0;

  cartItemsEl.replaceChildren();
  if(cart.length === 0){
    const empty = el("p", "", "Your basket is empty.");
    empty.id = "emptyCartMsg";
    cartItemsEl.appendChild(empty);
    return;
  }

  cart.forEach(item => {
    const row = el("div", "cart-item");
    const info = el("div", "cart-item-info");
    info.appendChild(el("h4", "", item.name));

    if(item.type === "prescription"){
      info.appendChild(el("span", "", "Pending pharmacist approval"));
      row.appendChild(info);
    }else{
      const price = Number(item.price) || 0;
      info.appendChild(el("span", "", money(price) + " each \u00B7 " + money(price * qtyOf(item))));
      row.appendChild(info);

      const stepper = el("div", "cart-qty");
      const minus = el("button", "", "\u2212");
      minus.type = "button";
      minus.setAttribute("aria-label", "Decrease quantity of " + item.name);
      minus.addEventListener("click", () => changeQty(item.id, -1));
      const plus = el("button", "", "+");
      plus.type = "button";
      plus.setAttribute("aria-label", "Increase quantity of " + item.name);
      plus.addEventListener("click", () => changeQty(item.id, 1));
      stepper.append(minus, el("span", "", String(qtyOf(item))), plus);
      row.appendChild(stepper);
    }

    const remove = el("button", "cart-item-remove");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + item.name);
    remove.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
    remove.addEventListener("click", () => removeFromCart(item.id));
    row.appendChild(remove);

    cartItemsEl.appendChild(row);
  });
}

/* ---------------- GRID RENDER ---------------- */
const SORTS = {
  "featured":   () => 0,
  "price-asc":  (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  "name":       (a, b) => a.name.localeCompare(b.name)
};

function getFiltered(){
  const term = searchTerm.trim().toLowerCase();
  return PRODUCTS
    .filter(p => {
      const matchesCat = currentCategory === "all" || p.cat === currentCategory;
      const matchesSearch = !term || (p.name + " " + p.tag).toLowerCase().includes(term);
      return matchesCat && matchesSearch;
    })
    .sort(SORTS[sortMode] || SORTS.featured);
}

function renderGrid(){
  const grid = $("#otcGrid");
  const noResults = $("#noResults");
  const filtered = getFiltered();

  $("#resultCount").textContent = "Showing " + filtered.length + (filtered.length === 1 ? " product" : " products");

  if(filtered.length === 0){
    grid.innerHTML = "";
    noResults.classList.remove("hidden");
    return;
  }
  noResults.classList.add("hidden");

  grid.innerHTML = filtered.map(p => {
    if(!(p.id in qtyState)) qtyState[p.id] = 1;
    return `
    <div class="product-card" data-id="${esc(p.id)}">
      <div class="product-img"><i class="fa-solid ${esc(p.icon)}" aria-hidden="true"></i></div>
      <span class="schedule-badge">${esc(p.tag)}</span>
      <h3>${esc(p.name)}</h3>
      <div class="price">R${p.price.toFixed(2)}</div>
      <div class="qty-row">
        <button type="button" class="qtyMinus" data-id="${esc(p.id)}" aria-label="Decrease quantity">&minus;</button>
        <span class="qty-value" id="qty-${esc(p.id)}">${qtyState[p.id]}</span>
        <button type="button" class="qtyPlus" data-id="${esc(p.id)}" aria-label="Increase quantity">+</button>
      </div>
      <button type="button" class="addToCartBtn" data-id="${esc(p.id)}">ADD TO BASKET</button>
    </div>`;
  }).join("");
}

// one listener for every card button (the grid is re-rendered on each filter change)
$("#otcGrid").addEventListener("click", e => {
  const btn = e.target.closest("button[data-id]");
  if(!btn) return;
  const id = btn.dataset.id;
  const qtyEl = document.getElementById("qty-" + id);

  if(btn.classList.contains("qtyMinus")){
    qtyState[id] = Math.max(1, (qtyState[id] || 1) - 1);
    qtyEl.textContent = qtyState[id];
  }else if(btn.classList.contains("qtyPlus")){
    qtyState[id] = (qtyState[id] || 1) + 1;
    qtyEl.textContent = qtyState[id];
  }else if(btn.classList.contains("addToCartBtn")){
    const product = PRODUCTS.find(p => p.id === id);
    if(!product) return;
    addToCart(product, qtyState[id] || 1);

    btn.textContent = "ADDED \u2713";
    btn.classList.add("added");
    setTimeout(() => {
      btn.textContent = "ADD TO BASKET";
      btn.classList.remove("added");
    }, 1200);

    qtyState[id] = 1;
    qtyEl.textContent = 1;
    openCart();
  }
});

/* ---------------- CATEGORY FILTER ---------------- */
function setCategory(cat, fromHash){
  const btn = $$(".catBtn").find(b => b.dataset.cat === cat);
  if(!btn) return;
  $$(".catBtn").forEach(b => {
    b.classList.toggle("active", b === btn);
    b.setAttribute("aria-pressed", String(b === btn));
  });
  currentCategory = cat;
  renderGrid();
  if(!fromHash){
    try{ history.replaceState(null, "", cat === "all" ? location.pathname + location.search : "#" + cat); }catch(e){ /* ignore */ }
  }
}

$$(".catBtn").forEach(btn => {
  btn.addEventListener("click", () => setCategory(btn.dataset.cat, false));
});

/* ---------------- SORT ---------------- */
$("#sortSelect").addEventListener("change", e => {
  sortMode = e.target.value;
  renderGrid();
});

/* ---------------- SEARCH ---------------- */
const searchForm = $("#searchForm");
const searchInput = $("#google");

searchForm.addEventListener("submit", e => {
  e.preventDefault();
  searchInput.blur();                     // closes the phone keyboard
  if(window.innerWidth <= 900){
    $("#categoryBar").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }
});
searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value;
  renderGrid();
});
searchInput.addEventListener("keydown", e => {
  if(e.key === "Escape" && searchInput.value){
    searchInput.value = "";
    searchTerm = "";
    renderGrid();
  }
});
$("#clearSearch").addEventListener("click", () => {
  searchInput.value = "";
  searchTerm = "";
  renderGrid();
  searchInput.focus();
});

/* ---------------- CART DRAWER TOGGLE ---------------- */
const cartDrawer = $("#cartDrawer");
const cartOverlay = $("#cartOverlay");

function openCart(){
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  cartOverlay.classList.add("open");
  $("#closeCart").focus();
}
function closeCart(){
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartOverlay.classList.remove("open");
}

$("#cartToggle").addEventListener("click", e => {
  e.preventDefault();
  openCart();
});
$("#closeCart").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);

$("#clearCartBtn").addEventListener("click", () => {
  saveCart([]);
  toast("Basket cleared");
});

$("#checkoutBtn").addEventListener("click", () => {
  if(cartCount() === 0){
    toast("Your basket is empty. Add some products first!");
    return;
  }
  toast("Proceeding to checkout... (checkout page coming soon)");
});

// keep the badge right when the basket changes in another tab or page
window.addEventListener("storage", e => { if(e.key === CART_KEY) renderCart(); });
window.addEventListener("pageshow", renderCart);

/* ---------------- ACCOUNT ICON (account page is not built yet) ---------------- */
const accountLink = $("#accountLink");
if(accountLink){
  accountLink.addEventListener("click", e => {
    e.preventDefault();
    toast("Account page coming soon.");
  });
}

/* ---------------- MOBILE MENU ---------------- */
const navbar = $("#navbar");
const navToggle = $("#navToggle");

function closeNav(){
  navbar.classList.remove("open");
  navToggle.setAttribute("aria-expanded", "false");
}
navToggle.addEventListener("click", () => {
  const open = navbar.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(open));
});
window.addEventListener("resize", () => {
  if(window.innerWidth > 900) closeNav();
});

/* ---------------- BACK TO TOP, YEAR, ESCAPE ---------------- */
const toTop = $("#toTop");
window.addEventListener("scroll", () => {
  toTop.classList.toggle("show", window.scrollY > 500);
}, { passive:true });
toTop.addEventListener("click", () => {
  window.scrollTo({ top:0, behavior: reduceMotion ? "auto" : "smooth" });
});
$("#year").textContent = new Date().getFullYear();

document.addEventListener("keydown", e => {
  if(e.key !== "Escape") return;
  if(cartDrawer.classList.contains("open")) closeCart();
  closeNav();
});

/* ---------------- INIT ---------------- */
renderGrid();
renderCart();

/* ---------------- OPEN CATEGORY FROM MENU LINKS (e.g. SPORTS.html#category) ---------------- */
function applyHash(){
  let hash = "";
  try{ hash = decodeURIComponent(location.hash.slice(1)); }catch(e){ /* bad hash */ }
  const known = $$(".catBtn").some(b => b.dataset.cat === hash);
  setCategory(known ? hash : "all", true);
}
window.addEventListener("hashchange", applyHash);
applyHash();
