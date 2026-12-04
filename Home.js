/* =====================================================================
   Hommie.js  -  Dis-Chem Online home page (rebuild of HOME.js)
   Modules: helpers, hero slideshow, menu, search, clinic booking,
            shared basket, back-to-top, global shortcuts.
   localStorage keys are unchanged ("dischemCart", "clinicBookings"),
   so OTC.html and DISPENSARY.html still share the same basket.
   ===================================================================== */

/* ---------------------------------------------------------------------
   Helpers
   --------------------------------------------------------------------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const toastEl = $('#toast');
let toastTimer;
function toast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/* ---------------------------------------------------------------------
   Hero slideshow (right-hand image)
   Same pictures as before, but a gentle sequential fade instead of a
   random swap every 0.8 seconds.
   --------------------------------------------------------------------- */
(function () {
  const image = $('#image');
  if (!image) return;

  const images = ["VIT.jpg", "VIT1.jpg", "VIT2.jpg", "VIT3.jpg", "PHARMACIST.jpg", "PHARMACIST1.jpg"];
  let index = 0;

  image.src = images[0];
  if (reduceMotion || images.length < 2) return;

  images.forEach(src => { const pre = new Image(); pre.src = src; });

  function show(next) {
    image.classList.add('is-fading');
    setTimeout(() => {
      image.onload = image.onerror = () => image.classList.remove('is-fading');
      image.src = images[next];
    }, 350);
  }

  setInterval(() => {
    if (document.hidden) return;
    index = (index + 1) % images.length;
    show(index);
  }, 4000);
})();

/* ---------------------------------------------------------------------
   Menu (phones: tap to open; dropdowns are CSS-only on desktop)
   --------------------------------------------------------------------- */
const navbar    = $('#navbar');
const navToggle = $('#navToggle');

function closeNav() {
  if (!navbar) return;
  navbar.classList.remove('open');
  if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
}

if (navToggle) {
  navToggle.addEventListener('click', () => {
    const open = navbar.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
  });
}
window.addEventListener('resize', () => {
  if (window.innerWidth > 900) closeNav();
});

/* ---------------------------------------------------------------------
   Clinic booking (calendar + time slots + form)
   --------------------------------------------------------------------- */
const bookClinic = $('#book');
const clinicDiv  = $('#clinic');
const clinicOverlay = $('#clinicOverlay');
let lastFocus = null;

function openClinic() {
  if (!clinicDiv) return;
  lastFocus = document.activeElement;
  clinicDiv.classList.add('open');
  if (clinicOverlay) clinicOverlay.classList.add('open');
  const closeBtn = $('#clinicCloseBtn');
  if (closeBtn) closeBtn.focus();
}
function closeClinic() {
  if (!clinicDiv) return;
  clinicDiv.classList.remove('open');
  if (clinicOverlay) clinicOverlay.classList.remove('open');
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function clinic() {   // kept so older markup calling clinic() still works
  if (clinicDiv.classList.contains('open')) closeClinic(); else openClinic();
}
window.clinic = clinic;

if (bookClinic) bookClinic.addEventListener('click', clinic);
const quickClinic = $('#quickClinic');
if (quickClinic) quickClinic.addEventListener('click', openClinic);
if (clinicOverlay) clinicOverlay.addEventListener('click', closeClinic);

(function () {
  const closeBtn = $('#clinicCloseBtn');
  if (closeBtn) closeBtn.addEventListener('click', closeClinic);

  const monthYearEl = $('#clinicMonthYear');
  const daysEl = $('#clinicDays');
  const prevBtn = $('#clinicPrev');
  const nextBtn = $('#clinicNext');
  const todayBtn = $('#clinicTodayBtn');
  const selectedDateEl = $('#clinicSelectedDate');
  const slotsEl = $('#clinicSlots');
  const form = $('#clinicBookingForm');
  const nameInput = $('#clinicName');
  const phoneInput = $('#clinicPhone');
  const emailInput = $('#clinicEmail');
  const serviceInput = $('#clinicService');
  const bookBtn = $('#clinicBookBtn');
  const confirmationEl = $('#clinicConfirmation');
  const myBookingsEl = $('#clinicMyBookings');

  if (!daysEl) return; // clinic calendar markup not present on this page

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const timeSlots = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];

  let viewDate = new Date();
  viewDate.setDate(1);
  let selectedDate = null;
  let selectedSlot = null;

  function loadBookings() {
    try { return JSON.parse(localStorage.getItem('clinicBookings')) || {}; }
    catch (e) { return {}; }
  }
  function saveBookings(data) {
    try { localStorage.setItem('clinicBookings', JSON.stringify(data)); } catch (e) { /* storage unavailable */ }
  }
  function dateKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function startOfToday() {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }
  function isPastDate(d) { return d < startOfToday(); }
  function isPastSlot(date, time) {          // today's slots that have already started
    if (dateKey(date) !== dateKey(new Date())) return false;
    return parseInt(time, 10) <= new Date().getHours();
  }

  function renderCalendar() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    monthYearEl.textContent = monthNames[month] + ' ' + year;

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const bookings = loadBookings();
    const today = startOfToday();

    daysEl.innerHTML = '';

    for (let i = 0; i < firstDay; i++) {
      daysEl.appendChild(el('div', 'clinic-day clinic-day-empty'));
    }

    for (let day = 1; day <= totalDays; day++) {
      const thisDate = new Date(year, month, day);
      const cell = el('div', 'clinic-day', String(day));
      const key = dateKey(thisDate);

      if (thisDate.getTime() === today.getTime()) cell.classList.add('clinic-day-today');

      if (isPastDate(thisDate) || thisDate.getDay() === 0) {   // no past days, closed on Sundays
        cell.classList.add('clinic-day-disabled');
        cell.setAttribute('aria-disabled', 'true');
      } else {
        cell.setAttribute('role', 'button');
        cell.tabIndex = 0;
        const pick = () => selectDate(thisDate, cell);
        cell.addEventListener('click', pick);
        cell.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
        });
      }

      if (bookings[key] && bookings[key].length >= timeSlots.length) cell.classList.add('clinic-day-full');
      if (selectedDate && dateKey(selectedDate) === key) cell.classList.add('clinic-day-selected');

      daysEl.appendChild(cell);
    }
  }

  function selectDate(date, cellEl) {
    selectedDate = date;
    selectedSlot = null;
    $$('.clinic-day-selected').forEach(c => c.classList.remove('clinic-day-selected'));
    if (cellEl) cellEl.classList.add('clinic-day-selected');

    selectedDateEl.textContent = date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    renderSlots();
    renderMyBookings();
    confirmationEl.textContent = '';
    bookBtn.disabled = true;
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    if (!selectedDate) return;
    const bookedTimes = (loadBookings()[dateKey(selectedDate)] || []).map(b => b.time);

    timeSlots.forEach(time => {
      const slotBtn = el('button', 'clinic-slot', time);
      slotBtn.type = 'button';

      if (bookedTimes.includes(time) || isPastSlot(selectedDate, time)) {
        slotBtn.classList.add('clinic-slot-booked');
        slotBtn.disabled = true;
      } else {
        slotBtn.addEventListener('click', () => {
          $$('.clinic-slot-selected').forEach(s => s.classList.remove('clinic-slot-selected'));
          slotBtn.classList.add('clinic-slot-selected');
          selectedSlot = time;
          checkFormValidity();
        });
      }
      slotsEl.appendChild(slotBtn);
    });
  }

  function renderMyBookings() {
    myBookingsEl.innerHTML = '';
    if (!selectedDate) return;
    const list = loadBookings()[dateKey(selectedDate)] || [];
    if (!list.length) return;

    myBookingsEl.appendChild(el('div', 'clinic-booked-title', 'Booked slots for this day:'));
    const ul = el('ul');
    list.forEach(b => ul.appendChild(el('li', '', b.time + ' - ' + b.service)));
    myBookingsEl.appendChild(ul);
  }

  function checkFormValidity() {
    const filled = nameInput.value.trim() && phoneInput.value.trim() && emailInput.value.trim() && serviceInput.value;
    bookBtn.disabled = !(filled && selectedSlot);
  }

  [nameInput, phoneInput, emailInput, serviceInput].forEach(input => {
    if (!input) return;
    input.addEventListener('input', checkFormValidity);
    input.addEventListener('change', checkFormValidity);
  });

  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!selectedDate || !selectedSlot) return;

      const bookings = loadBookings();
      const key = dateKey(selectedDate);
      if (!bookings[key]) bookings[key] = [];

      // another tab may have taken the slot since the page was opened
      if (bookings[key].some(b => b.time === selectedSlot)) {
        toast('That slot was just taken. Please pick another time.');
        selectedSlot = null;
        renderSlots();
        bookBtn.disabled = true;
        return;
      }

      const email = emailInput.value.trim();
      bookings[key].push({
        time: selectedSlot,
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        email: email,
        service: serviceInput.value
      });
      saveBookings(bookings);

      confirmationEl.textContent = 'Booking confirmed for ' + selectedSlot + ' on ' + selectedDateEl.textContent +
        '. A confirmation will be sent to ' + email + '.';

      form.reset();
      selectedSlot = null;
      bookBtn.disabled = true;

      renderCalendar();
      renderSlots();
      renderMyBookings();
    });
  }

  function shiftMonth(delta) {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1);
    renderCalendar();
  }
  [[prevBtn, -1], [nextBtn, 1]].forEach(([btn, delta]) => {
    if (!btn) return;
    btn.addEventListener('click', () => shiftMonth(delta));
    btn.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shiftMonth(delta); }
    });
  });
  if (todayBtn) todayBtn.addEventListener('click', () => {
    viewDate = new Date();
    viewDate.setDate(1);
    renderCalendar();
  });

  renderCalendar();
})();

/* ---------------------------------------------------------------------
   Shared shopping basket (promo items)
   Uses the same "dischemCart" key as OTC.js and DISPENSARY.js so items
   added here appear in the basket on those pages too.
   --------------------------------------------------------------------- */
const cartApi = (function () {
  const CART_KEY = "dischemCart";
  const FREE_DELIVERY_AT = 500;   // rand value for the free-delivery progress bar; set to 0 to hide it

  const cartToggleBtn = $('#cartToggle');
  const cartDrawerEl = $('#cartDrawer');
  const cartOverlayEl = $('#cartOverlay');
  const closeCartBtn = $('#closeCart');
  const cartItemsEl = $('#cartItems');
  const cartCountEl = $('#cartCount');
  const subtotalEl = $('#subtotalAmount');
  const checkoutBtn = $('#checkoutBtn');
  const clearBtn = $('#clearCartBtn');
  const meterEl = $('#deliveryMeter');
  const meterText = $('#deliveryText');
  const meterBar = $('#deliveryBar');

  if (!cartDrawerEl) return { open() {}, close() {}, isOpen: () => false };

  // product details come straight from the cards, so markup and cart can't drift apart
  const PROMO_PRODUCTS = $$('.product-card[data-id]').map(card => ({
    id: card.dataset.id,
    name: card.dataset.name,
    price: parseFloat(card.dataset.price)
  }));
  const qtyState = {};
  PROMO_PRODUCTS.forEach(p => { qtyState[p.id] = 1; });

  const money = n => 'R' + Number(n || 0).toFixed(2);
  let memoryCart = [];

  function getCart() {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY));
      return Array.isArray(c) ? c : [];
    } catch (e) {
      return memoryCart;
    }
  }
  function saveCart(cart) {
    memoryCart = cart;
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage unavailable */ }
    renderCart();
  }
  const qtyOf = item => Number(item.qty) || 1;

  function addToCart(product, qty) {
    const cart = getCart();
    const existing = cart.find(c => c.id === product.id);
    if (existing) existing.qty = qtyOf(existing) + qty;
    else cart.push({ id: product.id, name: product.name, price: product.price, qty: qty, type: "product" });
    saveCart(cart);
  }
  function changeQty(id, delta) {
    const cart = getCart();
    const item = cart.find(c => c.id === id);
    if (!item) return;
    item.qty = Math.max(1, qtyOf(item) + delta);
    saveCart(cart);
  }
  function removeFromCart(id) {
    saveCart(getCart().filter(item => item.id !== id));
  }
  const cartCount = () => getCart().reduce((sum, item) => sum + qtyOf(item), 0);
  const cartSubtotal = () => getCart().reduce((sum, item) => sum + (item.price ? item.price * qtyOf(item) : 0), 0);

  function renderCart() {
    const cart = getCart();
    const count = cartCount();
    const subtotal = cartSubtotal();

    if (cartCountEl) {
      const changed = cartCountEl.textContent !== String(count);
      cartCountEl.textContent = count;
      if (changed && !reduceMotion) {
        cartCountEl.classList.remove('bump');
        void cartCountEl.offsetWidth;
        cartCountEl.classList.add('bump');
      }
    }
    if (subtotalEl) subtotalEl.textContent = money(subtotal);

    if (meterEl) {
      if (FREE_DELIVERY_AT > 0 && cart.length) {
        meterEl.hidden = false;
        const left = FREE_DELIVERY_AT - subtotal;
        meterText.textContent = left > 0 ? 'Add ' + money(left) + ' more for free delivery' : 'You qualify for free delivery';
        meterBar.style.width = Math.min(100, (subtotal / FREE_DELIVERY_AT) * 100) + '%';
      } else {
        meterEl.hidden = true;
      }
    }
    if (clearBtn) clearBtn.hidden = cart.length === 0;
    if (!cartItemsEl) return;

    cartItemsEl.replaceChildren();
    if (cart.length === 0) {
      const empty = el('p', '', 'Your basket is empty.');
      empty.id = 'emptyCartMsg';
      cartItemsEl.appendChild(empty);
      return;
    }

    cart.forEach(item => {
      const row = el('div', 'cart-item');
      const info = el('div', 'cart-item-info');
      info.appendChild(el('h4', '', item.name));

      if (item.type === "prescription") {
        info.appendChild(el('span', '', 'Pending pharmacist approval'));
        row.appendChild(info);
      } else {
        const price = Number(item.price) || 0;
        info.appendChild(el('span', '', money(price) + ' each \u00B7 ' + money(price * qtyOf(item))));
        row.appendChild(info);

        const stepper = el('div', 'cart-qty');
        const minus = el('button', '', '\u2212');
        minus.type = 'button';
        minus.setAttribute('aria-label', 'Decrease quantity of ' + item.name);
        minus.addEventListener('click', () => changeQty(item.id, -1));
        const plus = el('button', '', '+');
        plus.type = 'button';
        plus.setAttribute('aria-label', 'Increase quantity of ' + item.name);
        plus.addEventListener('click', () => changeQty(item.id, 1));
        stepper.append(minus, el('span', '', String(qtyOf(item))), plus);
        row.appendChild(stepper);
      }

      const remove = el('button', 'cart-item-remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove ' + item.name);
      remove.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
      remove.addEventListener('click', () => removeFromCart(item.id));
      row.appendChild(remove);

      cartItemsEl.appendChild(row);
    });
  }

  function openCart() {
    cartDrawerEl.classList.add('open');
    cartDrawerEl.setAttribute('aria-hidden', 'false');
    cartOverlayEl.classList.add('open');
    if (closeCartBtn) closeCartBtn.focus();
  }
  function closeCart() {
    cartDrawerEl.classList.remove('open');
    cartDrawerEl.setAttribute('aria-hidden', 'true');
    cartOverlayEl.classList.remove('open');
  }

  if (cartToggleBtn) cartToggleBtn.addEventListener('click', e => { e.preventDefault(); openCart(); });
  if (closeCartBtn) closeCartBtn.addEventListener('click', closeCart);
  if (cartOverlayEl) cartOverlayEl.addEventListener('click', closeCart);
  if (clearBtn) clearBtn.addEventListener('click', () => { saveCart([]); toast('Basket cleared'); });

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      if (cartCount() === 0) { toast('Your basket is empty. Add some products first!'); return; }
      toast('Proceeding to checkout... (checkout page coming soon)');
    });
  }

  $$('.qtyMinus').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    qtyState[id] = Math.max(1, (qtyState[id] || 1) - 1);
    $('#qty-' + id).textContent = qtyState[id];
  }));
  $$('.qtyPlus').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    qtyState[id] = (qtyState[id] || 1) + 1;
    $('#qty-' + id).textContent = qtyState[id];
  }));

  $$('.addToCartBtn').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    const product = PROMO_PRODUCTS.find(p => p.id === id);
    if (!product) return;
    addToCart(product, qtyState[id] || 1);

    btn.textContent = 'ADDED \u2713';
    btn.classList.add('added');
    setTimeout(() => {
      btn.textContent = 'ADD TO BASKET';
      btn.classList.remove('added');
    }, 1200);

    qtyState[id] = 1;
    $('#qty-' + id).textContent = 1;
    openCart();
  }));

  // keep the badge right when the basket changes in another tab (OTC / DISPENSARY)
  window.addEventListener('storage', e => { if (e.key === CART_KEY) renderCart(); });
  // ...and when coming back to this page with the browser's back button
  window.addEventListener('pageshow', renderCart);

  renderCart();
  return { open: openCart, close: closeCart, isOpen: () => cartDrawerEl.classList.contains('open') };
})();

/* ---------------------------------------------------------------------
   Search
   Searches pages, sub-categories, promo products and on-page services.
   Built from the live markup, so new menu links are searchable automatically.
   --------------------------------------------------------------------- */
(function () {
  const form = $('#searchForm');
  const input = $('#google');
  const list = $('#searchResults');
  if (!form || !input || !list) return;

  // extra words people might type for each section
  const KEYWORDS = {
    vitamins: 'vitamin supplements multivitamin immunity vitamin c vitamin d zinc iron magnesium omega calcium',
    sports: 'fitness gym workout training protein whey creatine energy bcaa',
    baby: 'infant newborn nappies diapers formula wipes toddler',
    food: 'groceries snacks cereal breakfast healthy',
    otc: 'over the counter self medication pain relief headache flu cough cold allergy antacid schedule',
    dispensary: 'prescription script scripts chronic medication repeat pharmacist'
  };

  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

  function buildIndex() {
    const index = [];

    $$('.nav-list > li').forEach(li => {
      if (li.classList.contains('no-index')) return;   // AIR-IT has its own search entry below
      const top = $(':scope > a', li);
      if (!top) return;
      const name = top.textContent.trim();
      const title = name.charAt(0) + name.slice(1).toLowerCase();
      index.push({
        title: title, type: 'Category', icon: 'fa-tags',
        keywords: KEYWORDS[name.toLowerCase()] || '',
        action: { kind: 'link', href: top.getAttribute('href') }
      });
      $$('.submenu a', li).forEach(a => {
        const sub = a.textContent.trim();
        index.push({
          title: title + ' \u203A ' + sub.charAt(0) + sub.slice(1).toLowerCase(),
          type: 'Category', icon: 'fa-tag',
          keywords: name,
          action: { kind: 'link', href: a.getAttribute('href') }
        });
      });
    });

    $$('.product-card[data-id]').forEach(card => {
      index.push({
        title: card.dataset.name, type: 'Promo \u00B7 R' + Number(card.dataset.price).toFixed(2),
        icon: 'fa-percent', keywords: 'promotion special deal sale discount',
        action: { kind: 'product', id: card.dataset.id }
      });
    });

    index.push(
      { title: 'Clinic booking', type: 'Service', icon: 'fa-user-doctor',
        keywords: 'appointment clinic nurse vaccination vaccine screening consultation flu shot medication review book',
        action: { kind: 'clinic' } },
      
      { title: 'AIR-IT drone delivery', type: 'Service', icon: 'fa-paper-plane',
        keywords: 'airit air it drone delivery fast track tracking order courier',
        action: { kind: 'link', href: 'AIRIT.html' } },
      { title: 'Promotions', type: 'On this page', icon: 'fa-percent',
        keywords: 'specials sale discount deals 25% off promo',
        action: { kind: 'scroll', target: '#footter' } },
      { title: 'Better Rewards', type: 'On this page', icon: 'fa-gift',
        keywords: 'rewards loyalty vault vouchers points',
        action: { kind: 'scroll', target: '#contents' } }
    );
    return index;
  }
  const INDEX = buildIndex();

  function scoreEntry(entry, tokens) {
    const titleWords = words(entry.title);
    const allWords = titleWords.concat(words(entry.keywords));
    const haystack = norm(entry.title + ' ' + entry.keywords);
    let total = 0;
    for (const t of tokens) {
      let s = 0;
      if (titleWords.some(w => w.startsWith(t))) s = 3;
      else if (allWords.some(w => w.startsWith(t))) s = 2;
      else if (t.length > 2 && haystack.includes(t)) s = 1;
      if (!s) return 0;
      total += s;
    }
    return total;
  }

  function search(query) {
    const tokens = words(query);
    if (!tokens.length) return [];
    return INDEX
      .map(entry => ({ entry, score: scoreEntry(entry, tokens) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(r => r.entry);
  }

  let results = [];
  let active = -1;

  function setOpen(open) {
    list.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (!open) input.removeAttribute('aria-activedescendant');
  }
  function setActive(i) {
    const items = $$('li[role="option"]', list);
    items.forEach(li => li.classList.remove('active'));
    active = i;
    if (i >= 0 && items[i]) {
      items[i].classList.add('active');
      items[i].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', items[i].id);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function render(query) {
    list.replaceChildren();
    results = search(query);
    active = -1;

    if (!query.trim()) { setOpen(false); return; }

    if (!results.length) {
      const li = el('li', 'no-results');
      li.appendChild(el('p', '', 'No results for \u201C' + query.trim() + '\u201D. Try one of these:'));
      ['vitamins', 'baby', 'pain relief', 'protein', 'clinic'].forEach(term => {
        const chip = el('button', 'search-chip', term);
        chip.type = 'button';
        chip.addEventListener('mousedown', e => e.preventDefault());
        chip.addEventListener('click', () => { input.value = term; render(term); input.focus(); });
        li.appendChild(chip);
      });
      list.appendChild(li);
      setOpen(true);
      return;
    }

    results.forEach((entry, i) => {
      const li = el('li');
      li.id = 'sr-' + i;
      li.setAttribute('role', 'option');
      const icon = el('i', 'fa ' + entry.icon);
      icon.setAttribute('aria-hidden', 'true');
      li.append(icon, el('span', 'sr-title', entry.title), el('span', 'sr-meta', entry.type));
      li.addEventListener('mousedown', e => e.preventDefault());   // keep focus in the input
      li.addEventListener('click', () => choose(entry));
      li.addEventListener('mousemove', () => { if (active !== i) setActive(i); });
      list.appendChild(li);
    });
    setOpen(true);
  }

  function choose(entry) {
    setOpen(false);
    const a = entry.action;
    switch (a.kind) {
      case 'link':
        window.location.href = a.href;
        break;
      case 'product': {
        const card = $('.product-card[data-id="' + a.id + '"]');
        if (!card) break;
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        card.classList.remove('flash');
        void card.offsetWidth;
        card.classList.add('flash');
        break;
      }
      case 'clinic':
        openClinic();
        break;
      case 'cart':
        cartApi.open();
        break;
      case 'scroll': {
        const target = $(a.target);
        if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        break;
      }
    }
  }

  input.addEventListener('input', () => render(input.value));
  input.addEventListener('focus', () => { if (input.value.trim()) render(input.value); });
  input.addEventListener('keydown', e => {
    const open = !list.hidden && results.length;
    if (e.key === 'ArrowDown' && open) { e.preventDefault(); setActive((active + 1) % results.length); }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); setActive(active <= 0 ? results.length - 1 : active - 1); }
    else if (e.key === 'Escape') { setOpen(false); }
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) { input.focus(); return; }
    if (list.hidden || !$$('li', list).length) render(q);
    if (!results.length) return;                      // "no results" message stays visible
    choose(results[active >= 0 ? active : 0]);
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('#search')) setOpen(false);
  });
})();

/* ---------------------------------------------------------------------
   Back to top, footer year, global shortcuts
   --------------------------------------------------------------------- */
(function () {
  const toTop = $('#toTop');
  if (toTop) {
    window.addEventListener('scroll', () => {
      toTop.classList.toggle('show', window.scrollY > 500);
    }, { passive: true });
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (cartApi.isOpen()) cartApi.close();
    if (clinicDiv && clinicDiv.classList.contains('open')) closeClinic();
    closeNav();
  });
})();
