/* =====================================================================
   COLLECTION.js  -  Dis-Chem Online "Book for Collection" page

   1. Product lists (over the counter + repeat medicine)
   2. Collection order (shares the "dischemCart" basket with the rest of the site)
   3. FINALISE ORDER -> choose a 10-minute collection slot -> order placed
   4. Maria can add recommended products to the order

   No online payment: the customer pays in store at the collection counter.

   NOTE: bookings are saved in localStorage, so the "one customer per slot"
   rule only works inside one browser. For a real shop the bookings must be
   saved on a server/database. All slot checks go through isSlotTaken() and
   saveBookings(), so those two functions are the only ones to change.
   ===================================================================== */

/* ---------------------------------------------------------------------
   Settings (change these to suit the store)
   --------------------------------------------------------------------- */
var SLOT_MINUTES = 10;      // every collection appointment is 10 minutes
var LEAD_MINUTES = 30;      // the pharmacy needs 30 minutes to prepare an order
var MAX_DAYS_AHEAD = 30;    // how far ahead a customer can book

// Opening hours by day of the week: [open hour, close hour]. 0 = Sunday (closed)
var OPENING_HOURS = {
  0: null,
  1: [9, 17],
  2: [9, 17],
  3: [9, 17],
  4: [9, 17],
  5: [9, 17],
  6: [9, 13]
};

var CART_KEY = 'dischemCart';
var BOOKINGS_KEY = 'collectionBookings';
var MINE_KEY = 'myCollections';

/* ---------------------------------------------------------------------
   Product data (sample prices)
   --------------------------------------------------------------------- */
var otcCategories = ['All', 'Pain & fever', 'Cold, flu & allergy', 'Stomach', 'Skin & first aid', 'Vitamins & sleep'];

var otcProducts = [
  { id: 'otc-paracetamol', name: 'Paracetamol 500mg tablets (24)', category: 'Pain & fever', price: 39.99, icon: 'fa-tablets' },
  { id: 'otc-ibuprofen', name: 'Ibuprofen 200mg tablets (20)', category: 'Pain & fever', price: 54.99, icon: 'fa-pills' },
  { id: 'otc-gel', name: 'Pain relief gel (50g)', category: 'Pain & fever', price: 74.99, icon: 'fa-hand-holding-medical' },
  { id: 'otc-lozenges', name: 'Throat lozenges (16)', category: 'Cold, flu & allergy', price: 42.00, icon: 'fa-head-side-cough' },
  { id: 'otc-drycough', name: 'Dry cough syrup (100ml)', category: 'Cold, flu & allergy', price: 64.99, icon: 'fa-bottle-droplet' },
  { id: 'otc-chesty', name: 'Chesty cough syrup (100ml)', category: 'Cold, flu & allergy', price: 64.99, icon: 'fa-bottle-droplet' },
  { id: 'otc-saline', name: 'Saline nasal spray (20ml)', category: 'Cold, flu & allergy', price: 59.99, icon: 'fa-wind' },
  { id: 'otc-cetirizine', name: 'Cetirizine 10mg tablets (30)', category: 'Cold, flu & allergy', price: 89.99, icon: 'fa-capsules' },
  { id: 'otc-antacid', name: 'Antacid chewable tablets (24)', category: 'Stomach', price: 38.00, icon: 'fa-tablets' },
  { id: 'otc-ors', name: 'Oral rehydration sachets (6)', category: 'Stomach', price: 49.99, icon: 'fa-droplet' },
  { id: 'otc-fibre', name: 'Fibre supplement (200g)', category: 'Stomach', price: 79.99, icon: 'fa-leaf' },
  { id: 'otc-hydrocortisone', name: 'Hydrocortisone 1% cream (15g)', category: 'Skin & first aid', price: 69.99, icon: 'fa-vial' },
  { id: 'otc-calamine', name: 'Calamine lotion (100ml)', category: 'Skin & first aid', price: 32.99, icon: 'fa-bottle-droplet' },
  { id: 'otc-plasters', name: 'Assorted plasters (20)', category: 'Skin & first aid', price: 24.99, icon: 'fa-bandage' },
  { id: 'otc-multivit', name: 'Multivitamin tablets (30)', category: 'Vitamins & sleep', price: 99.99, icon: 'fa-sun' },
  { id: 'otc-sleep', name: 'Herbal sleep aid (30 tablets)', category: 'Vitamins & sleep', price: 109.99, icon: 'fa-moon' }
];

// Repeat (chronic) medicine: no price, the pharmacist prices it from the script
var repeatProducts = [
  { id: 'rep-amlodipine', name: 'Amlodipine tablets', group: 'Blood pressure', icon: 'fa-heart-pulse' },
  { id: 'rep-enalapril', name: 'Enalapril tablets', group: 'Blood pressure', icon: 'fa-heart-pulse' },
  { id: 'rep-losartan', name: 'Losartan tablets', group: 'Blood pressure', icon: 'fa-heart-pulse' },
  { id: 'rep-hydrochlorothiazide', name: 'Hydrochlorothiazide tablets', group: 'Blood pressure', icon: 'fa-heart-pulse' },
  { id: 'rep-metformin', name: 'Metformin tablets', group: 'Diabetes', icon: 'fa-droplet' },
  { id: 'rep-atorvastatin', name: 'Atorvastatin tablets', group: 'Cholesterol', icon: 'fa-pills' },
  { id: 'rep-levothyroxine', name: 'Levothyroxine tablets', group: 'Thyroid', icon: 'fa-capsules' },
  { id: 'rep-salbutamol', name: 'Salbutamol inhaler', group: 'Asthma', icon: 'fa-lungs' }
];

/* ---------------------------------------------------------------------
   Small helpers
   --------------------------------------------------------------------- */
function $(selector) { return document.querySelector(selector); }
function $$(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }

function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function pad(n) { return n < 10 ? '0' + n : String(n); }
function money(n) { return 'R' + Number(n || 0).toFixed(2); }

var toastEl = $('#toast');
var toastTimer;
function toast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
}

// Read and write JSON in localStorage (never crashes if storage is blocked)
function readJSON(key, fallback) {
  try {
    var value = JSON.parse(localStorage.getItem(key));
    if (value === null || value === undefined) return fallback;
    return value;
  } catch (e) {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

function findProduct(id) {
  var i;
  for (i = 0; i < otcProducts.length; i++) {
    if (otcProducts[i].id === id) return otcProducts[i];
  }
  for (i = 0; i < repeatProducts.length; i++) {
    if (repeatProducts[i].id === id) return repeatProducts[i];
  }
  return null;
}

/* ---------------------------------------------------------------------
   Menu (phones: tap to open)
   --------------------------------------------------------------------- */
var navbar = $('#navbar');
var navToggle = $('#navToggle');

function closeNav() {
  if (!navbar) return;
  navbar.classList.remove('open');
  if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
}
if (navToggle) {
  navToggle.addEventListener('click', function () {
    var isOpen = navbar.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
}
window.addEventListener('resize', function () {
  if (window.innerWidth > 900) closeNav();
});

/* ---------------------------------------------------------------------
   Collection order (the shared basket)
   --------------------------------------------------------------------- */
function getCart() {
  var cart = readJSON(CART_KEY, []);
  return Array.isArray(cart) ? cart : [];
}
function saveCart(cart) {
  writeJSON(CART_KEY, cart);
  renderOrder();
  updateRepeatButtons();
}
function qtyOf(item) { return Number(item.qty) || 1; }
function isRepeat(item) { return item.type === 'prescription'; }

function findInCart(cart, id) {
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].id === id) return cart[i];
  }
  return null;
}

function addProduct(product, qty) {
  var cart = getCart();
  var existing = findInCart(cart, product.id);

  if (product.price === undefined) {
    // repeat medicine: only one of each
    if (existing) { toast(product.name + ' is already in your order'); return; }
    cart.push({ id: product.id, name: product.name, qty: 1, type: 'prescription' });
  } else if (existing) {
    existing.qty = qtyOf(existing) + qty;
  } else {
    cart.push({ id: product.id, name: product.name, price: product.price, qty: qty, type: 'product' });
  }
  saveCart(cart);
  toast('Added ' + product.name);
  pulseOrder();
}

function changeQty(id, change) {
  var cart = getCart();
  var item = findInCart(cart, id);
  if (!item) return;
  item.qty = Math.max(1, qtyOf(item) + change);
  saveCart(cart);
}

function removeItem(id) {
  var cart = getCart();
  var newCart = [];
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].id !== id) newCart.push(cart[i]);
  }
  saveCart(newCart);
}

function pulseOrder() {
  var panel = $('#orderPanel');
  panel.classList.remove('pulse');
  void panel.offsetWidth;          // restart the animation
  panel.classList.add('pulse');
}

var orderItemsEl = $('#orderItems');
var orderTotalsEl = $('#orderTotals');
var orderTotalEl = $('#orderTotal');
var repeatPriceNote = $('#repeatPriceNote');
var repeatConfirmEl = $('#repeatConfirm');
var repeatCheck = $('#repeatCheck');
var finaliseBtn = $('#finaliseBtn');
var clearOrderBtn = $('#clearOrderBtn');
var cartCountEl = $('#cartCount');

function renderOrder() {
  var cart = getCart();
  var count = 0;
  var total = 0;
  var hasRepeat = false;
  var i;

  orderItemsEl.innerHTML = '';

  if (cart.length === 0) {
    orderItemsEl.appendChild(el('p', 'order-empty', 'Your order is empty. Choose your medicine from the lists, or ask Maria.'));
  }

  for (i = 0; i < cart.length; i++) {
    var item = cart[i];
    var row = el('div', 'cart-item');
    var info = el('div', 'cart-item-info');
    info.appendChild(el('h4', '', item.name));

    if (isRepeat(item)) {
      hasRepeat = true;
      count = count + 1;
      info.appendChild(el('span', '', 'Repeat medicine - pharmacist checks your script'));
      row.appendChild(info);
    } else {
      var price = Number(item.price) || 0;
      count = count + qtyOf(item);
      total = total + price * qtyOf(item);
      info.appendChild(el('span', '', money(price) + ' each \u00B7 ' + money(price * qtyOf(item))));
      row.appendChild(info);

      var stepper = el('div', 'cart-qty');
      var minus = el('button', '', '\u2212');
      minus.type = 'button';
      minus.setAttribute('aria-label', 'Decrease quantity of ' + item.name);
      minus.setAttribute('data-id', item.id);
      minus.addEventListener('click', function () { changeQty(this.getAttribute('data-id'), -1); });
      var plus = el('button', '', '+');
      plus.type = 'button';
      plus.setAttribute('aria-label', 'Increase quantity of ' + item.name);
      plus.setAttribute('data-id', item.id);
      plus.addEventListener('click', function () { changeQty(this.getAttribute('data-id'), 1); });
      stepper.appendChild(minus);
      stepper.appendChild(el('span', '', String(qtyOf(item))));
      stepper.appendChild(plus);
      row.appendChild(stepper);
    }

    var remove = el('button', 'cart-item-remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove ' + item.name);
    remove.setAttribute('data-id', item.id);
    remove.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
    remove.addEventListener('click', function () { removeItem(this.getAttribute('data-id')); });
    row.appendChild(remove);

    orderItemsEl.appendChild(row);
  }

  cartCountEl.textContent = count;
  orderTotalsEl.hidden = (cart.length === 0);
  orderTotalEl.textContent = money(total);
  repeatPriceNote.hidden = !hasRepeat;
  repeatConfirmEl.hidden = !hasRepeat;
  if (!hasRepeat) repeatCheck.checked = false;
  finaliseBtn.disabled = (cart.length === 0);
  clearOrderBtn.hidden = (cart.length === 0);
}

clearOrderBtn.addEventListener('click', function () {
  saveCart([]);
  toast('Order cleared');
});

// Keep the page right when the basket changes in another tab, or on back button
window.addEventListener('storage', function (e) {
  if (e.key === CART_KEY) { renderOrder(); updateRepeatButtons(); }
  if (e.key === BOOKINGS_KEY || e.key === MINE_KEY) { renderMyCollections(); }
});
window.addEventListener('pageshow', function () { renderOrder(); updateRepeatButtons(); renderMyCollections(); });

/* ---------------------------------------------------------------------
   Product lists
   --------------------------------------------------------------------- */
var otcGrid = $('#otcGrid');
var repeatGrid = $('#repeatGrid');
var otcChips = $('#otcChips');
var currentCategory = 'All';
var searchText = '';

function buildOtcCard(product) {
  var card = el('div', 'product-card');
  card.setAttribute('data-id', product.id);
  card.setAttribute('data-category', product.category);
  card.setAttribute('data-name', product.name.toLowerCase());

  var img = el('div', 'product-img product-icon');
  img.innerHTML = '<i class="fa ' + product.icon + '" aria-hidden="true"></i>';
  card.appendChild(img);

  card.appendChild(el('h3', '', product.name));
  card.appendChild(el('div', 'price', money(product.price)));

  var row = el('div', 'qty-row');
  var minus = el('button', '', '\u2212');
  minus.type = 'button';
  minus.setAttribute('aria-label', 'Decrease quantity');
  var qty = el('span', 'qty-value', '1');
  var plus = el('button', '', '+');
  plus.type = 'button';
  plus.setAttribute('aria-label', 'Increase quantity');
  minus.addEventListener('click', function () {
    var n = parseInt(qty.textContent, 10);
    if (n > 1) qty.textContent = n - 1;
  });
  plus.addEventListener('click', function () {
    qty.textContent = parseInt(qty.textContent, 10) + 1;
  });
  row.appendChild(minus);
  row.appendChild(qty);
  row.appendChild(plus);
  card.appendChild(row);

  var addBtn = el('button', 'addToCartBtn', 'ADD TO ORDER');
  addBtn.type = 'button';
  addBtn.addEventListener('click', function () {
    addProduct(product, parseInt(qty.textContent, 10));
    qty.textContent = '1';
    addBtn.textContent = 'ADDED \u2713';
    addBtn.classList.add('added');
    setTimeout(function () {
      addBtn.textContent = 'ADD TO ORDER';
      addBtn.classList.remove('added');
    }, 1200);
  });
  card.appendChild(addBtn);

  return card;
}

function buildRepeatCard(product) {
  var card = el('div', 'product-card');
  card.setAttribute('data-id', product.id);
  card.setAttribute('data-name', (product.name + ' ' + product.group).toLowerCase());

  var img = el('div', 'product-img product-icon');
  img.innerHTML = '<i class="fa ' + product.icon + '" aria-hidden="true"></i>';
  card.appendChild(img);

  card.appendChild(el('h3', '', product.name));
  card.appendChild(el('div', 'tag', product.group));

  var addBtn = el('button', 'addToCartBtn repeat-add', 'ADD TO REPEAT ORDER');
  addBtn.type = 'button';
  addBtn.setAttribute('data-id', product.id);
  addBtn.addEventListener('click', function () { addProduct(product, 1); });
  card.appendChild(addBtn);

  return card;
}

// Shows "IN YOUR ORDER" on repeat items that were already added
function updateRepeatButtons() {
  var cart = getCart();
  var buttons = $$('.repeat-add');
  for (var i = 0; i < buttons.length; i++) {
    var inOrder = findInCart(cart, buttons[i].getAttribute('data-id')) !== null;
    buttons[i].textContent = inOrder ? 'IN YOUR ORDER \u2713' : 'ADD TO REPEAT ORDER';
    buttons[i].classList.toggle('added', inOrder);
  }
}

function buildChips() {
  for (var i = 0; i < otcCategories.length; i++) {
    var chip = el('button', 'chip', otcCategories[i]);
    chip.type = 'button';
    chip.setAttribute('data-category', otcCategories[i]);
    chip.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    if (i === 0) chip.classList.add('active');
    chip.addEventListener('click', function () {
      currentCategory = this.getAttribute('data-category');
      var all = $$('.chip');
      for (var j = 0; j < all.length; j++) {
        var on = all[j] === this;
        all[j].classList.toggle('active', on);
        all[j].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      applyFilters();
    });
    otcChips.appendChild(chip);
  }
}

// Hide cards that do not match the chosen category or the search text
function applyFilters() {
  var otcShown = 0;
  var repeatShown = 0;
  var i, card, matchesText, matchesCategory;

  var otcCards = otcGrid.children;
  for (i = 0; i < otcCards.length; i++) {
    card = otcCards[i];
    matchesText = card.getAttribute('data-name').indexOf(searchText) !== -1;
    matchesCategory = (currentCategory === 'All') || (card.getAttribute('data-category') === currentCategory);
    card.classList.toggle('is-hidden', !(matchesText && matchesCategory));
    if (matchesText && matchesCategory) otcShown++;
  }

  var repeatCards = repeatGrid.children;
  for (i = 0; i < repeatCards.length; i++) {
    card = repeatCards[i];
    matchesText = card.getAttribute('data-name').indexOf(searchText) !== -1;
    card.classList.toggle('is-hidden', !matchesText);
    if (matchesText) repeatShown++;
  }

  $('#otcEmpty').classList.toggle('is-hidden', otcShown > 0);
  $('#repeatEmpty').classList.toggle('is-hidden', repeatShown > 0);
}

var searchInput = $('#google');
searchInput.addEventListener('input', function () {
  searchText = searchInput.value.trim().toLowerCase();
  applyFilters();
});
$('#searchForm').addEventListener('submit', function (e) {
  e.preventDefault();
  applyFilters();
  $('#otcSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

(function buildLists() {
  var i;
  buildChips();
  for (i = 0; i < otcProducts.length; i++) otcGrid.appendChild(buildOtcCard(otcProducts[i]));
  for (i = 0; i < repeatProducts.length; i++) repeatGrid.appendChild(buildRepeatCard(repeatProducts[i]));
})();

/* ---------------------------------------------------------------------
   Collection bookings (one customer per 10-minute slot)
   Bookings look like:  { "2026-12-08": [ { time: "10:20", ref: "...", ... } ] }
   --------------------------------------------------------------------- */
function loadBookings() { return readJSON(BOOKINGS_KEY, {}); }
function saveBookings(bookings) { return writeJSON(BOOKINGS_KEY, bookings); }

// Is this slot already booked by somebody?
function isSlotTaken(bookings, key, time) {
  var list = bookings[key] || [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].time === time) return true;
  }
  return false;
}

function dateKey(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function startOfToday() {
  var t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}
function minutesToText(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
function textToMinutes(t) {
  var parts = t.split(':');
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}
function slotLabel(time) {
  return time + ' \u2013 ' + minutesToText(textToMinutes(time) + SLOT_MINUTES);
}
function longDate(d) {
  return d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function dateFromKey(key) {
  var p = key.split('-');
  return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
}

// All slot start times (in minutes) for a date. Empty list = closed.
function getSlotsForDate(date) {
  var hours = OPENING_HOURS[date.getDay()];
  var slots = [];
  if (!hours) return slots;
  for (var m = hours[0] * 60; m + SLOT_MINUTES <= hours[1] * 60; m += SLOT_MINUTES) {
    slots.push(m);
  }
  return slots;
}

// A slot is too soon (or already gone) if it starts before now + LEAD_MINUTES
function slotHasPassed(date, startMinutes) {
  var slotStart = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, startMinutes);
  var earliest = new Date(Date.now() + LEAD_MINUTES * 60000);
  return slotStart < earliest;
}

// Returns: 'open', 'full', 'closed', 'past' or 'toofar'
function getDayStatus(date, bookings) {
  var today = startOfToday();
  var lastDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + MAX_DAYS_AHEAD);
  if (date < today) return 'past';
  if (date > lastDay) return 'toofar';

  var slots = getSlotsForDate(date);
  if (slots.length === 0) return 'closed';

  var key = dateKey(date);
  var free = 0;
  var upcoming = 0;
  for (var i = 0; i < slots.length; i++) {
    if (slotHasPassed(date, slots[i])) continue;
    upcoming++;
    if (!isSlotTaken(bookings, key, minutesToText(slots[i]))) free++;
  }
  if (free > 0) return 'open';
  if (upcoming > 0) return 'full';
  return 'past';
}

/* ---------------------------------------------------------------------
   Collection slot modal (calendar + 10-minute slots + details)
   --------------------------------------------------------------------- */
var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

var pickupEl = $('#pickup');
var pickupOverlay = $('#pickupOverlay');
var pkWrap = $('#pkWrap');
var pkDone = $('#pkDone');
var pkMonthYear = $('#pkMonthYear');
var pkDays = $('#pkDays');
var pkSelectedDate = $('#pkSelectedDate');
var pkSlots = $('#pkSlots');
var pkSlotSummary = $('#pkSlotSummary');
var pkForm = $('#pkForm');
var pkName = $('#pkName');
var pkPhone = $('#pkPhone');
var pkEmail = $('#pkEmail');
var pkConfirmBtn = $('#pkConfirmBtn');
var pkError = $('#pkError');

var viewDate = new Date();
viewDate.setDate(1);
var selectedDate = null;
var selectedSlot = null;
var lastFocus = null;

function openPickup() {
  lastFocus = document.activeElement;
  selectedDate = null;
  selectedSlot = null;
  pkWrap.hidden = false;
  pkDone.hidden = true;
  pkError.textContent = '';
  pkSelectedDate.textContent = 'Select a date';
  pkSlots.innerHTML = '';
  pkSlotSummary.textContent = '';
  pkConfirmBtn.disabled = true;
  viewDate = new Date();
  viewDate.setDate(1);
  renderCalendar();
  pickupEl.classList.add('open');
  pickupOverlay.classList.add('open');
  $('#pkCloseBtn').focus();
}

function closePickup() {
  pickupEl.classList.remove('open');
  pickupOverlay.classList.remove('open');
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

function renderCalendar() {
  var year = viewDate.getFullYear();
  var month = viewDate.getMonth();
  pkMonthYear.textContent = monthNames[month] + ' ' + year;

  var firstDay = new Date(year, month, 1).getDay();
  var totalDays = new Date(year, month + 1, 0).getDate();
  var bookings = loadBookings();
  var today = startOfToday();
  var i;

  pkDays.innerHTML = '';

  for (i = 0; i < firstDay; i++) {
    pkDays.appendChild(el('div', 'pk-day pk-day-empty'));
  }

  for (i = 1; i <= totalDays; i++) {
    var thisDate = new Date(year, month, i);
    var cell = el('div', 'pk-day', String(i));
    var status = getDayStatus(thisDate, bookings);

    if (thisDate.getTime() === today.getTime()) cell.classList.add('pk-day-today');

    if (status === 'open') {
      cell.setAttribute('role', 'button');
      cell.tabIndex = 0;
      cell.setAttribute('data-date', dateKey(thisDate));
      cell.addEventListener('click', onDayClick);
      cell.addEventListener('keydown', onDayKey);
    } else {
      cell.classList.add(status === 'full' ? 'pk-day-full' : 'pk-day-disabled');
      cell.setAttribute('aria-disabled', 'true');
      if (status === 'full') cell.title = 'Fully booked';
    }

    if (selectedDate && dateKey(selectedDate) === dateKey(thisDate)) cell.classList.add('pk-day-selected');
    pkDays.appendChild(cell);
  }
}

function onDayClick() { selectDate(dateFromKey(this.getAttribute('data-date'))); }
function onDayKey(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    selectDate(dateFromKey(this.getAttribute('data-date')));
  }
}

function selectDate(date) {
  selectedDate = date;
  selectedSlot = null;
  pkError.textContent = '';
  pkSelectedDate.textContent = longDate(date);
  pkSlotSummary.textContent = '';
  renderCalendar();
  renderSlots();
  checkForm();
}

function renderSlots() {
  pkSlots.innerHTML = '';
  if (!selectedDate) return;

  var key = dateKey(selectedDate);
  var bookings = loadBookings();
  var slots = getSlotsForDate(selectedDate);

  for (var i = 0; i < slots.length; i++) {
    if (slotHasPassed(selectedDate, slots[i])) continue;   // too soon: not shown

    var time = minutesToText(slots[i]);
    var btn = el('button', 'pk-slot', time);
    btn.type = 'button';
    btn.title = slotLabel(time);
    btn.setAttribute('data-time', time);

    if (isSlotTaken(bookings, key, time)) {
      btn.classList.add('pk-slot-booked');
      btn.disabled = true;
      btn.title = 'Already booked';
    } else {
      if (selectedSlot === time) btn.classList.add('pk-slot-selected');
      btn.addEventListener('click', onSlotClick);
    }
    pkSlots.appendChild(btn);
  }
}

function onSlotClick() {
  selectedSlot = this.getAttribute('data-time');
  var all = $$('.pk-slot-selected');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('pk-slot-selected');
  this.classList.add('pk-slot-selected');
  pkSlotSummary.textContent = 'Your slot: ' + slotLabel(selectedSlot) + ' (' + SLOT_MINUTES + ' minutes)';
  pkError.textContent = '';
  checkForm();
}

// The confirm button only works when a slot is chosen and the details are valid
function checkForm() {
  pkConfirmBtn.disabled = !(selectedDate && selectedSlot && pkForm.checkValidity());
}
pkName.addEventListener('input', checkForm);
pkPhone.addEventListener('input', checkForm);
pkEmail.addEventListener('input', checkForm);

function shiftMonth(change) {
  viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + change, 1);
  renderCalendar();
}
function arrowKey(e, change) {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shiftMonth(change); }
}
$('#pkPrev').addEventListener('click', function () { shiftMonth(-1); });
$('#pkNext').addEventListener('click', function () { shiftMonth(1); });
$('#pkPrev').addEventListener('keydown', function (e) { arrowKey(e, -1); });
$('#pkNext').addEventListener('keydown', function (e) { arrowKey(e, 1); });
$('#pkTodayBtn').addEventListener('click', function () {
  viewDate = new Date();
  viewDate.setDate(1);
  renderCalendar();
});

$('#pkCloseBtn').addEventListener('click', closePickup);
pickupOverlay.addEventListener('click', closePickup);
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  if (pickupEl.classList.contains('open')) closePickup();
  closeNav();
});

// FINALISE ORDER button on the page
finaliseBtn.addEventListener('click', function () {
  var cart = getCart();
  var hasRepeat = false;
  for (var i = 0; i < cart.length; i++) {
    if (isRepeat(cart[i])) hasRepeat = true;
  }
  if (cart.length === 0) { toast('Your order is empty. Add some medicine first.'); return; }
  if (hasRepeat && !repeatCheck.checked) {
    toast('Please confirm that you have a valid repeat script.');
    repeatConfirmEl.classList.add('needs-tick');
    repeatCheck.focus();
    return;
  }
  repeatConfirmEl.classList.remove('needs-tick');
  openPickup();
});

function makeReference() {
  var letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var ref = 'DC-';
  for (var i = 0; i < 6; i++) {
    ref = ref + letters.charAt(Math.floor(Math.random() * letters.length));
  }
  return ref;
}

// Place the order: save the booking, clear the basket, show the confirmation
pkForm.addEventListener('submit', function (e) {
  e.preventDefault();
  if (!selectedDate || !selectedSlot) return;

  var cart = getCart();
  if (cart.length === 0) {
    pkError.textContent = 'Your order is empty.';
    return;
  }

  // Check again: someone may have taken this slot while the window was open
  var bookings = loadBookings();
  var key = dateKey(selectedDate);
  if (isSlotTaken(bookings, key, selectedSlot)) {
    pkError.textContent = 'Sorry, that slot was just booked. Please choose another time.';
    selectedSlot = null;
    pkSlotSummary.textContent = '';
    renderCalendar();
    renderSlots();
    checkForm();
    return;
  }

  // Build the order
  var items = [];
  var total = 0;
  var hasRepeat = false;
  for (var i = 0; i < cart.length; i++) {
    items.push({ name: cart[i].name, qty: qtyOf(cart[i]), price: cart[i].price || 0, type: cart[i].type });
    if (isRepeat(cart[i])) hasRepeat = true;
    else total = total + (Number(cart[i].price) || 0) * qtyOf(cart[i]);
  }

  var booking = {
    time: selectedSlot,
    ref: makeReference(),
    name: pkName.value.trim(),
    phone: pkPhone.value.trim(),
    email: pkEmail.value.trim(),
    items: items,
    total: total,
    hasRepeat: hasRepeat
  };

  if (!bookings[key]) bookings[key] = [];
  bookings[key].push(booking);

  if (!saveBookings(bookings)) {
    pkError.textContent = 'Sorry, we could not save your booking in this browser. Please try again.';
    return;
  }

  // Remember it for "Your collection" on this page
  var mine = readJSON(MINE_KEY, []);
  mine.push({ ref: booking.ref, date: key, time: booking.time });
  writeJSON(MINE_KEY, mine);

  var chosenDate = selectedDate;
  saveCart([]);
  repeatCheck.checked = false;
  showDone(booking, chosenDate);
  renderMyCollections();
});

function showDone(booking, date) {
  pkWrap.hidden = true;
  pkDone.hidden = false;
  pkDone.innerHTML = '';

  pkDone.appendChild(el('i', 'fa fa-circle-check pk-done-icon'));
  pkDone.appendChild(el('h3', '', 'Your order is placed'));
  pkDone.appendChild(el('p', 'pk-done-ref', 'Reference: ' + booking.ref));
  pkDone.appendChild(el('p', 'pk-done-slot', longDate(date)));
  pkDone.appendChild(el('p', 'pk-done-slot', 'Collection slot: ' + slotLabel(booking.time) + ' (' + SLOT_MINUTES + ' minutes)'));

  var list = el('ul', 'pk-done-items');
  for (var i = 0; i < booking.items.length; i++) {
    var line = booking.items[i].name;
    if (booking.items[i].type !== 'prescription') line = booking.items[i].qty + ' x ' + line;
    list.appendChild(el('li', '', line));
  }
  pkDone.appendChild(list);

  var totalText = 'Estimated total: ' + money(booking.total);
  if (booking.hasRepeat) totalText = totalText + ' + repeat medicine (priced by the pharmacist)';
  pkDone.appendChild(el('p', 'pk-done-total', totalText));

  pkDone.appendChild(el('p', 'pk-done-note', 'Please pay in store at the collection counter, once you are satisfied with your order. Show this reference at the counter.' + (booking.hasRepeat ? ' Bring your repeat script and ID for the pharmacist to check.' : '')));

  var closeBtn = el('button', 'pk-book-btn', 'DONE');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', closePickup);
  pkDone.appendChild(closeBtn);
  closeBtn.focus();
}

/* ---------------------------------------------------------------------
   Your upcoming collections (with cancel, which frees the slot again)
   --------------------------------------------------------------------- */
var myCollectionsEl = $('#myCollections');

function renderMyCollections() {
  var mine = readJSON(MINE_KEY, []);
  var upcoming = [];
  var i;

  for (i = 0; i < mine.length; i++) {
    var slotEnd = dateFromKey(mine[i].date);
    slotEnd.setMinutes(textToMinutes(mine[i].time) + SLOT_MINUTES);
    if (slotEnd > new Date()) upcoming.push(mine[i]);       // hide collections that are over
  }

  myCollectionsEl.innerHTML = '';
  if (upcoming.length === 0) return;

  myCollectionsEl.appendChild(el('h3', '', 'YOUR COLLECTIONS'));
  for (i = 0; i < upcoming.length; i++) {
    var box = el('div', 'my-collection');
    box.appendChild(el('strong', '', longDate(dateFromKey(upcoming[i].date))));
    box.appendChild(el('span', '', slotLabel(upcoming[i].time)));
    box.appendChild(el('span', '', 'Ref: ' + upcoming[i].ref + ' \u00B7 pay in store'));

    var cancel = el('button', 'cancel-collection', 'Cancel collection');
    cancel.type = 'button';
    cancel.setAttribute('data-ref', upcoming[i].ref);
    cancel.addEventListener('click', function () { cancelCollection(this.getAttribute('data-ref')); });
    box.appendChild(cancel);
    myCollectionsEl.appendChild(box);
  }
}

function cancelCollection(ref) {
  if (!window.confirm('Cancel this collection? Your time slot will be given up.')) return;

  var bookings = loadBookings();
  var keys = Object.keys(bookings);
  for (var i = 0; i < keys.length; i++) {
    var kept = [];
    for (var j = 0; j < bookings[keys[i]].length; j++) {
      if (bookings[keys[i]][j].ref !== ref) kept.push(bookings[keys[i]][j]);
    }
    bookings[keys[i]] = kept;
  }
  saveBookings(bookings);

  var mine = readJSON(MINE_KEY, []);
  var keepMine = [];
  for (var k = 0; k < mine.length; k++) {
    if (mine[k].ref !== ref) keepMine.push(mine[k]);
  }
  writeJSON(MINE_KEY, keepMine);

  renderMyCollections();
  toast('Collection cancelled. The slot is free again.');
}

/* ---------------------------------------------------------------------
   Maria can add products to the order (used by maria.js)
   --------------------------------------------------------------------- */
window.mariaCollection = {
  getName: function (id) {
    var p = findProduct(id);
    return p ? p.name : '';
  },
  add: function (id) {
    var p = findProduct(id);
    if (p) addProduct(p, 1);
  }
};

/* ---------------------------------------------------------------------
   Back to top, footer year, first render
   --------------------------------------------------------------------- */
var toTop = $('#toTop');
window.addEventListener('scroll', function () {
  toTop.classList.toggle('show', window.scrollY > 500);
}, { passive: true });
toTop.addEventListener('click', function () {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
$('#year').textContent = new Date().getFullYear();

renderOrder();
updateRepeatButtons();
renderMyCollections();
