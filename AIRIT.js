/* =====================================================================
   AIRIT.js - AIR-IT drone delivery page.
   Loads AFTER Home.js and reuses its helpers ($, $$, el, toast) and the
   shared basket (cartApi, localStorage key "dischemCart").
   ===================================================================== */
(function () {
  'use strict';

  const HUB = { lat: -26.1347, lon: 28.0689 };   // Melrose Arch
  const MAX_KM = 5, MAX_KG = 2.5, KG_PER_ITEM = 0.3;
  const FEE = 39, FREE_AT = 500;                 // AIR-IT fee (rand); free above FREE_AT. Edit as needed.
  const DEMO_SPEED = 20;                         // demo mode: 1 real minute = 20 delivery minutes
  const PACK = 0.5, DISPATCH = 2, TAKEOFF = 2.5; // delivery-clock minutes

  // approximate suburb centres, used if the address lookup is unavailable
  const SUBURBS = {
    'melrose arch': [-26.1347, 28.0689], 'melrose': [-26.1400, 28.0640], 'illovo': [-26.1274, 28.0467],
    'rosebank': [-26.1459, 28.0436], 'parktown north': [-26.1400, 28.0330], 'houghton': [-26.1654, 28.0589],
    'dunkeld': [-26.1330, 28.0270], 'hyde park': [-26.1240, 28.0300], 'sandton': [-26.1076, 28.0567],
    'sandhurst': [-26.1050, 28.0750], 'wynberg': [-26.1170, 28.0910], 'alexandra': [-26.1020, 28.0990],
    'bramley': [-26.1000, 28.1050], 'orange grove': [-26.1700, 28.0870], 'linksfield': [-26.1550, 28.1000],
    'bryanston': [-26.0590, 28.0150], 'fourways': [-26.0230, 28.0110], 'randburg': [-26.0940, 28.0060],
    'edenvale': [-26.1400, 28.1500], 'soweto': [-26.2670, 27.8580]
  };

  const PRODUCTS = [
    ['air1', 'Pain Relief Tablets 24s', 49, 'fa-capsules'], ['air2', 'Cold & Flu Capsules', 79, 'fa-head-side-cough'],
    ['air3', 'Antacid Chewables', 52, 'fa-pills'], ['air4', 'Allergy Relief Tablets', 89, 'fa-wind'],
    ['air5', 'Vitamin C Effervescent', 119, 'fa-lemon'], ['air6', 'Rehydration Sachets', 65, 'fa-glass-water'],
    ['air7', 'Digital Thermometer', 135, 'fa-temperature-half'], ['air8', 'Plasters Assorted', 35, 'fa-bandage']
  ];

  const money = n => 'R' + Number(n || 0).toFixed(2);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } }
  };

  /* ---------------- how it works (tabs) ---------------- */
  const HOW = [
    ['fa-mobile-screen-button', '1 Order', 'Enter your address and cell number, then pick your items. We confirm you are inside the 5 km zone around Melrose Arch.'],
    ['fa-user-nurse', '2 Pack', 'A Dis-Chem pharmacist checks your order and seals it in a tamper-proof AIR-IT pod (up to 2.5 kg).'],
    ['fa-plane', '3 Fly', 'Your drone takes off on a direct route. Follow it live on the map. Delivery is within 15 minutes of dispatch.'],
    ['fa-box-open', '4 Receive', 'The drone hovers at your location and lowers your parcel. Confirm with your 4-digit PIN.']
  ];
  (function () {
    const tabs = $('#howTabs'), body = $('#howBody');
    function show(i) {
      $$('button', tabs).forEach((b, n) => b.setAttribute('aria-selected', String(n === i)));
      body.replaceChildren();
      const ic = el('i', 'fa ' + HOW[i][0]); ic.setAttribute('aria-hidden', 'true');
      body.append(ic, el('p', '', HOW[i][2]));
    }
    HOW.forEach((s, i) => {
      const b = el('button', '', s[1]);
      b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { clearInterval(auto); show(i); });
      tabs.appendChild(b);
    });
    let n = 0; show(0);
    const auto = setInterval(() => { n = (n + 1) % HOW.length; show(n); }, 6000);
  })();

  /* ---------------- product cards (same markup as Home promos) ---------------- */
  const grid = $('#airGrid');
  PRODUCTS.forEach(([id, name, price, icon]) => {
    const c = el('div', 'product-card');
    c.dataset.id = id; c.dataset.name = name; c.dataset.price = price; c.dataset.tag = 'AIR-IT';
    c.innerHTML = '<div class="product-img"><i class="fa ' + icon + '" aria-hidden="true"></i></div><h3></h3>' +
      '<div class="price">' + money(price) + '</div><div class="qty-row">' +
      '<button type="button" class="qtyMinus" data-id="' + id + '" aria-label="Decrease quantity">&minus;</button>' +
      '<span class="qty-value" id="qty-' + id + '">1</span>' +
      '<button type="button" class="qtyPlus" data-id="' + id + '" aria-label="Increase quantity">+</button></div>' +
      '<button type="button" class="addToCartBtn" data-id="' + id + '">ADD TO BASKET</button>';
    $('h3', c).textContent = name.toUpperCase();
    grid.appendChild(c);
  });
  /* The shared basket in Home.js wires up .product-card buttons when it loads, before these cards exist,
     so the AIR-IT cards are wired here with the same behaviour. */
  const qty = {};
  PRODUCTS.forEach(p => { qty[p[0]] = 1; });
  grid.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.dataset.id, p = PRODUCTS.find(x => x[0] === id); if (!p) return;
    if (b.classList.contains('qtyMinus') || b.classList.contains('qtyPlus')) {
      qty[id] = Math.max(1, qty[id] + (b.classList.contains('qtyPlus') ? 1 : -1));
      $('#qty-' + id).textContent = qty[id];
    } else if (b.classList.contains('addToCartBtn')) {
      const cart = cartApi.get(), have = cart.find(c => c.id === id);
      if (have) have.qty = (Number(have.qty) || 1) + qty[id];
      else cart.push({ id: id, name: p[1], price: p[2], qty: qty[id], type: 'product' });
      try { localStorage.setItem('dischemCart', JSON.stringify(cart)); } catch (err) { /* ignore */ }
      window.dispatchEvent(new StorageEvent('storage', { key: 'dischemCart' }));
      b.textContent = 'ADDED \u2713'; b.classList.add('added');
      setTimeout(() => { b.textContent = 'ADD TO BASKET'; b.classList.remove('added'); }, 1200);
      qty[id] = 1; $('#qty-' + id).textContent = 1;
      cartApi.open();
    }
  });

  /* ---------------- maps ---------------- */
  function drawMap(svg, o) {            // o: {px,py (km east/north of hub), scale (px per km), rings}
    const C = 200;
    let x = C + (o.px || 0) * o.scale, y = C - (o.py || 0) * o.scale;
    const d = Math.hypot(x - C, y - C);
    if (d > 175) { x = C + (x - C) * 175 / d; y = C + (y - C) * 175 / d; }
    let s = '';
    for (let k = o.rings; k >= 1; k--) s += '<circle cx="200" cy="200" r="' + k * o.scale + '" class="ring' + (k === o.rings && o.edge ? ' ring-edge' : '') + '"/>';
    if (o.edge) s += '<text x="200" y="' + (200 - o.rings * o.scale - 6) + '" text-anchor="middle" class="map-t">5 KM LIMIT</text>';
    if (o.hasPin) s += '<line x1="200" y1="200" x2="' + x + '" y2="' + y + '" class="route"/>';
    s += '<circle class="hub-pulse" cx="200" cy="200" r="6"/><circle class="hub" cx="200" cy="200" r="7"/><text x="200" y="222" text-anchor="middle" class="map-t">MELROSE ARCH</text>';
    if (o.hasPin) s += '<circle class="pin" cx="' + x + '" cy="' + y + '" r="8"/><text x="' + x + '" y="' + (y - 14) + '" text-anchor="middle" class="map-t">YOU</text>';
    if (o.drone) s += '<use class="mapdrone" id="mapDrone" href="#ico-drone" width="38" height="38" transform="translate(181 181)"/>';
    svg.innerHTML = s;
    return { x: x, y: y };
  }
  function offsets(lat, lon) {
    return { px: (lon - HUB.lon) * 111.32 * Math.cos(HUB.lat * Math.PI / 180), py: (lat - HUB.lat) * 110.57 };
  }
  const distKm = (lat, lon) => { const o = offsets(lat, lon); return Math.hypot(o.px, o.py); };
  const covMap = $('#covMap');
  drawMap(covMap, { scale: 30, rings: 5, edge: true });

  /* ---------------- step 1: address check ---------------- */
  const addr = $('#addr'), cell = $('#cell'), msg = $('#checkMsg'), chips = $('#chips');
  let D = store.get('airitDelivery');      // {address, phone, lat, lon, km} once verified
  function say(text, cls) { msg.textContent = text; msg.className = 'msg' + (cls ? ' ' + cls : ''); }
  function normPhone(v) {
    let d = String(v).replace(/[\s\-()]/g, '');
    if (d.startsWith('+27')) d = '0' + d.slice(3); else if (/^27\d{9}$/.test(d)) d = '0' + d.slice(2);
    return /^0[6-8]\d{8}$/.test(d) ? d : null;
  }
  async function geocode(q) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4500);
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=za&bounded=1&viewbox=27.6,-25.8,28.5,-26.5&q=' + encodeURIComponent(q), { signal: ctl.signal });
      const j = await r.json();
      return j[0] ? { lat: Number(j[0].lat), lon: Number(j[0].lon) } : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  function suburbMatch(text) {
    const t = text.toLowerCase();
    const k = Object.keys(SUBURBS).filter(s => t.includes(s)).sort((a, b) => b.length - a.length)[0];
    return k ? { lat: SUBURBS[k][0], lon: SUBURBS[k][1] } : null;
  }
  function showChips() {
    chips.replaceChildren();
    ['Melrose', 'Illovo', 'Rosebank', 'Houghton', 'Sandton', 'Edenvale'].forEach(n => {
      const c = el('button', 'search-chip', n); c.type = 'button';
      c.addEventListener('click', () => { addr.value = (addr.value ? addr.value.replace(/,?\s*$/, '') + ', ' : '') + n; verify(); });
      chips.appendChild(c);
    });
  }
  function result(loc, phone) {
    const o = offsets(loc.lat, loc.lon), km = Math.hypot(o.px, o.py), inside = km <= MAX_KM;
    drawMap(covMap, { scale: 30, rings: 5, edge: true, px: o.px, py: o.py, hasPin: true });
    chips.replaceChildren();
    if (inside) {
      const eta = Math.round(2 + km * 2.2);
      D = { address: addr.value.trim(), phone: phone, lat: loc.lat, lon: loc.lon, km: km };
      store.set('airitDelivery', D);
      say('Great news! You are about ' + km.toFixed(1) + ' km from Melrose Arch. Flight time is roughly ' + eta + ' minutes after dispatch.', 'ok');
    } else {
      D = null; store.del('airitDelivery');
      say('Sorry, you are about ' + km.toFixed(1) + ' km away. AIR-IT only serves addresses within 5 km of Melrose Arch for now. Our standard delivery is still available on the OTC page.', 'bad');
    }
    review();
  }
  async function verify() {
    const a = addr.value.trim(), phone = normPhone(cell.value);
    if (a.length < 4) { say('Please enter your delivery address.', 'bad'); addr.focus(); return; }
    if (!phone) { say('Please enter a valid South African cell number, e.g. 082 123 4567.', 'bad'); cell.focus(); return; }
    say('Locating your address\u2026');
    $('#checkBtn').disabled = true;
    const loc = (await geocode(a)) || suburbMatch(a);
    $('#checkBtn').disabled = false;
    if (!loc) { say('We could not find that address. Add your suburb, tap one below, or use your location.', 'bad'); showChips(); return; }
    result(loc, phone);
  }
  $('#addrForm').addEventListener('submit', e => { e.preventDefault(); verify(); });
  $('#useLoc').addEventListener('click', () => {
    const phone = normPhone(cell.value);
    if (!phone) { say('Enter your cell number first, then tap Use my location.', 'bad'); cell.focus(); return; }
    if (!navigator.geolocation) { say('Location is not available on this device. Please type your address.', 'bad'); return; }
    say('Finding your location\u2026');
    navigator.geolocation.getCurrentPosition(
      p => { if (!addr.value.trim()) addr.value = 'My current location'; result({ lat: p.coords.latitude, lon: p.coords.longitude }, phone); },
      () => say('We could not get your location. Please type your address instead.', 'bad'),
      { timeout: 8000 });
  });
  [addr, cell].forEach(i => i.addEventListener('input', () => {
    if (D) { D = null; store.del('airitDelivery'); drawMap(covMap, { scale: 30, rings: 5, edge: true }); say('Details changed. Tap Check my address again.'); review(); }
  }));
  if (D) {
    addr.value = D.address; cell.value = D.phone;
    const o = offsets(D.lat, D.lon);
    drawMap(covMap, { scale: 30, rings: 5, edge: true, px: o.px, py: o.py, hasPin: true });
    say('Address verified: about ' + D.km.toFixed(1) + ' km from Melrose Arch.', 'ok');
  }

  /* ---------------- step 3: review & place ---------------- */
  function review() {
    const cart = cartApi.get();
    const n = cart.reduce((s, i) => s + (Number(i.qty) || 1), 0);
    const kg = n * KG_PER_ITEM;
    const sub = cart.reduce((s, i) => s + (i.price ? i.price * (Number(i.qty) || 1) : 0), 0);
    const fee = n ? (sub >= FREE_AT ? 0 : FEE) : 0;
    const list = $('#revList'); list.replaceChildren();
    if (!n) list.appendChild(el('p', '', 'Your basket is empty. Add items above.'));
    cart.forEach(i => {
      const r = el('div', 'rv');
      r.append(el('span', '', (Number(i.qty) || 1) + ' \u00D7 ' + i.name), el('span', '', i.type === 'prescription' ? 'Pharmacist approval' : money((i.price || 0) * (Number(i.qty) || 1))));
      list.appendChild(r);
    });
    $('#payBar').style.width = Math.min(100, kg / MAX_KG * 100) + '%';
    $('#payBar').classList.toggle('over', kg > MAX_KG);
    $('#payTxt').textContent = 'Load: ' + kg.toFixed(1) + ' / ' + MAX_KG + ' kg' + (kg > MAX_KG ? ' (too heavy, remove some items)' : '');
    $('#revSub').textContent = money(sub); $('#revFee').textContent = money(fee); $('#revTotal').textContent = money(sub + fee);
    const ok = { addr: !!D, phone: !!normPhone(cell.value), items: n > 0, load: n > 0 && kg <= MAX_KG };
    $$('#checks li').forEach(li => li.classList.toggle('ok', ok[li.dataset.k]));
    $('#placeBtn').disabled = !Object.values(ok).every(Boolean) || !!order;
  }
  document.addEventListener('cartchange', review);
  window.dischemCheckout = () => $('#reviewSec').scrollIntoView({ behavior: 'smooth', block: 'start' });

  $('#placeBtn').addEventListener('click', () => {
    if (!D) return;
    const cart = cartApi.get(), o = offsets(D.lat, D.lon), km = Math.hypot(o.px, o.py);
    order = {
      id: 'AIR-' + Math.floor(10000 + Math.random() * 90000), items: cart, px: o.px, py: o.py, km: km,
      f: Math.max(3, Math.round(2 + km * 2.2)),               // flight minutes (always inside the 15 min promise)
      pin: String(Math.floor(1000 + Math.random() * 9000)), sim: 0, t: Date.now(), speed: DEMO_SPEED, done: false
    };
    store.set('airitOrder', order);
    cartApi.clear();
    toast('Order ' + order.id + ' placed. Your pharmacist is on it!');
    startTrack();
    $('#trackSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------------- tracking ---------------- */
  let order = store.get('airitOrder'), timer = null, spot = null, lastSave = 0, cancelArmed = false;
  const STEPS = ['Order confirmed', 'Pharmacist packing', 'Drone dispatched', 'In flight to you', 'Arrived at your location'];
  const MSGS = [
    'Your order is in. A pharmacist is about to start packing.',
    'Your pharmacist is checking and sealing your parcel.',
    'Pre-flight checks done. Your drone is dispatched!',
    'Your drone is on its way. Keep an eye on the sky.',
    'Your drone is hovering at your location. Go outside and collect your parcel.',
    'Delivered. Thank you for flying AIR-IT!'
  ];
  function startTrack() {
    $('#trackSection').hidden = false;
    $('#trkPin').textContent = order.pin;
    $('#trkSteps').replaceChildren(...STEPS.map(s => el('li', '', s)));
    spot = drawMap($('#trkMap'), { scale: Math.min(60, 140 / Math.max(order.km, 0.8)), rings: 0, px: order.px, py: order.py, hasPin: true, drone: true });
    clearInterval(timer); timer = setInterval(tick, 250); tick(); review();
  }
  function tick() {
    const now = Date.now();
    if (!order.done) order.sim += (now - order.t) / 60000 * order.speed;
    order.t = now;
    const arrive = TAKEOFF + order.f;
    const st = order.done ? 5 : order.sim < PACK ? 0 : order.sim < DISPATCH ? 1 : order.sim < TAKEOFF ? 2 : order.sim < arrive ? 3 : 4;
    const p = Math.min(1, Math.max(0, (order.sim - TAKEOFF) / order.f));
    $$('#trkSteps li').forEach((li, i) => { li.className = i < st ? 'done' : i === st ? 'now' : ''; });
    $('#trkMsg').textContent = MSGS[st];
    $('#trkEta').textContent = st >= 4 ? (st === 5 ? 'DELIVERED' : 'ARRIVED') : 'Arriving in ' + Math.max(1, Math.ceil(arrive - order.sim)) + ' min';
    const flying = st === 3;
    $('#tDist').textContent = (order.km * (1 - p)).toFixed(1) + ' km';
    $('#tSpeed').textContent = flying ? '58 km/h' : '0 km/h';
    $('#tAlt').textContent = flying ? '60 m' : st === 4 ? '12 m' : '0 m';
    $('#tBat').textContent = Math.max(60, Math.round(100 - order.sim * 1.2)) + '%';
    const dr = $('#mapDrone');
    if (dr && spot) dr.setAttribute('transform', 'translate(' + (200 + (spot.x - 200) * p - 19) + ' ' + (200 + (spot.y - 200) * p - 19 + (st === 4 ? Math.sin(now / 300) * 3 : 0)) + ')');
    $('#handover').hidden = st !== 4;
    $('#cancelBtn').hidden = st > 1 || order.done;
    $('#newBtn').hidden = !order.done;
    $('#speedBtn').hidden = order.done;
    $('#speedBtn').textContent = order.speed > 1 ? 'Demo speed \u00D7' + DEMO_SPEED + ': ON' : 'Real time: ON';
    if (now - lastSave > 2000 || order.done) { store.set('airitOrder', order); lastSave = now; }
    if (order.done) clearInterval(timer);
  }
  $('#speedBtn').addEventListener('click', () => { order.speed = order.speed > 1 ? 1 : DEMO_SPEED; tick(); });
  $('#pinBtn').addEventListener('click', () => {
    if ($('#pinIn').value.trim() === order.pin) { order.done = true; tick(); toast('Parcel handover confirmed'); }
    else { toast('That PIN does not match. Check the PIN shown on this page.'); $('#pinIn').focus(); }
  });
  $('#shareBtn').addEventListener('click', async () => {
    const url = location.href.split('#')[0] + '#track';
    try { if (navigator.share) await navigator.share({ title: 'My AIR-IT delivery', url: url }); else { await navigator.clipboard.writeText(url); toast('Tracking link copied'); } }
    catch (e) { /* user cancelled */ }
  });
  $('#cancelBtn').addEventListener('click', e => {
    if (!cancelArmed) { cancelArmed = true; e.target.textContent = 'Tap again to confirm'; setTimeout(() => { cancelArmed = false; e.target.textContent = 'Cancel order'; }, 4000); return; }
    clearInterval(timer); order = null; store.del('airitOrder'); $('#trackSection').hidden = true; cancelArmed = false;
    e.target.textContent = 'Cancel order'; toast('Order cancelled'); review();
  });
  $('#newBtn').addEventListener('click', () => {
    order = null; store.del('airitOrder'); $('#trackSection').hidden = true; review();
    $('#deliverySec').scrollIntoView({ behavior: 'smooth' });
  });

  review();
  if (order) { startTrack(); if (location.hash === '#track') $('#trackSection').scrollIntoView(); }
})();
