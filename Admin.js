/* =====================================================================
   Admin.js  -  Dis-Chem Online admin dashboard
   Sections: helpers, data, calculations, drawing, controls.

   WHERE THE NUMBERS COME FROM
   The dashboard reads a list of orders from localStorage under the key
   "dischemOrders". If that key is empty it uses made-up demo orders so
   you can see the page working. Each order looks like this:

   {
     id: "DC-10001",
     customer: "Thandi Nkosi",
     date: "2026-11-28T10:30:00",
     items: [
       { name: "Whey Protein", department: "Sports", qty: 2, price: 450 }
     ]
   }

   When your checkout saves orders in that shape, the dashboard shows
   your real figures with no other changes.
   ===================================================================== */

/* ---------------------------------------------------------------------
   Helpers
   --------------------------------------------------------------------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ORDERS_KEY = 'dischemOrders';
const ONE_DAY = 24 * 60 * 60 * 1000;
const VIP_COUNT = 5;          // how many VIP customers to show
const PRODUCT_COUNT = 8;      // how many top products to show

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

// 1234.5 becomes "R1,234.50"
function money(n) {
  const fixed = Number(n || 0).toFixed(2);
  return 'R' + fixed.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function whole(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function percent(n) {
  return n.toFixed(1) + '%';
}

function formatDate(date) {
  return date.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysAgoText(date) {
  const days = Math.floor((Date.now() - date.getTime()) / ONE_DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return days + ' days ago';
}

function initials(name) {
  const parts = name.split(' ');
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (first + last).toUpperCase();
}

/* ---------------------------------------------------------------------
   Data: real orders if they exist, otherwise demo orders
   --------------------------------------------------------------------- */
const PRODUCTS = [
  { name: 'Centrum Sachets',           department: 'Vitamins',   price: 280, weight: 5 },
  { name: 'Solal Collagen',            department: 'Vitamins',   price: 399, weight: 4 },
  { name: 'Vitamin C 1000mg',          department: 'Vitamins',   price: 149, weight: 6 },
  { name: 'Probiotic Daily',           department: 'Vitamins',   price: 329, weight: 3 },
  { name: 'Prenatal Multivitamin',     department: 'Vitamins',   price: 259, weight: 3 },
  { name: 'Whey Protein',              department: 'Sports',     price: 450, weight: 6 },
  { name: 'Creatine Monohydrate',      department: 'Sports',     price: 349, weight: 4 },
  { name: 'Pre-Workout Powder',        department: 'Sports',     price: 379, weight: 3 },
  { name: 'Electrolyte Sport Drink',   department: 'Sports',     price: 59,  weight: 5 },
  { name: 'Resistance Bands',          department: 'Sports',     price: 199, weight: 2 },
  { name: 'Baby Formula Stage 1',      department: 'Baby',       price: 249, weight: 6 },
  { name: 'Baby Wipes 3-Pack',         department: 'Baby',       price: 89,  weight: 6 },
  { name: 'Nappies Size 3 (72)',       department: 'Baby',       price: 289, weight: 5 },
  { name: 'Baby Lotion',               department: 'Baby',       price: 79,  weight: 3 },
  { name: 'Kelloggs Coco Pops',        department: 'Food',       price: 45,  weight: 5 },
  { name: 'Rooibos Tea',               department: 'Food',       price: 42,  weight: 3 },
  { name: 'Protein Bars (12)',         department: 'Food',       price: 219, weight: 3 },
  { name: 'Honey 500g',                department: 'Food',       price: 95,  weight: 2 },
  { name: 'Panado 24s',                department: 'OTC',        price: 49,  weight: 7 },
  { name: 'Allergex Tablets',          department: 'OTC',        price: 69,  weight: 4 },
  { name: 'Strepsils Lozenges',        department: 'OTC',        price: 62,  weight: 4 },
  { name: 'Betadine Antiseptic',       department: 'OTC',        price: 74,  weight: 3 },
  { name: 'Gaviscon Liquid',           department: 'OTC',        price: 118, weight: 3 },
  { name: 'Chronic Script Pack',       department: 'Dispensary', price: 320, weight: 5 },
  { name: 'Acute Script Pack',         department: 'Dispensary', price: 185, weight: 4 }
];

const CUSTOMERS = [
  { name: 'Thandi Nkosi',        weight: 9 },
  { name: 'Pieter van der Merwe', weight: 8 },
  { name: 'Aisha Patel',         weight: 8 },
  { name: 'Sipho Dlamini',       weight: 7 },
  { name: 'Lerato Mokoena',      weight: 7 },
  { name: 'Johan Botha',         weight: 6 },
  { name: 'Nomsa Khumalo',       weight: 6 },
  { name: 'Riaan Pretorius',     weight: 5 },
  { name: 'Zanele Mahlangu',     weight: 5 },
  { name: 'Fatima Moosa',        weight: 5 },
  { name: 'Kabelo Molefe',       weight: 4 },
  { name: 'Anele Sithole',       weight: 4 },
  { name: 'Megan Naidoo',        weight: 4 },
  { name: 'Themba Zulu',         weight: 3 },
  { name: 'Charlene Jacobs',     weight: 3 },
  { name: 'Bongani Ndlovu',      weight: 3 },
  { name: 'Yusuf Ismail',        weight: 3 },
  { name: 'Palesa Mthembu',      weight: 2 },
  { name: 'Dineo Radebe',        weight: 2 },
  { name: 'Werner Steyn',        weight: 2 },
  { name: 'Naledi Kgosana',      weight: 2 },
  { name: 'Sanele Cele',         weight: 1 },
  { name: 'Heidi Kruger',        weight: 1 },
  { name: 'Tumelo Mabaso',       weight: 1 }
];

// Simple repeatable "random" numbers, so the demo data is the same every visit
function makeRandom(seed) {
  return function () {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

// Pick one thing from a list, favouring items with a bigger "weight"
function pickWeighted(list, random) {
  let total = 0;
  for (let i = 0; i < list.length; i++) total += list[i].weight;

  let target = random() * total;
  for (let i = 0; i < list.length; i++) {
    target -= list[i].weight;
    if (target <= 0) return list[i];
  }
  return list[list.length - 1];
}

function makeDemoOrders() {
  const random = makeRandom(2026);
  const orders = [];

  for (let i = 0; i < 320; i++) {
    const customer = pickWeighted(CUSTOMERS, random);

    // spread orders over the last 90 days
    const daysBack = Math.floor(random() * 90);
    const date = new Date(Date.now() - daysBack * ONE_DAY - Math.floor(random() * 10) * 3600000);

    const items = [];
    const itemCount = 1 + Math.floor(random() * 4);
    for (let n = 0; n < itemCount; n++) {
      const product = pickWeighted(PRODUCTS, random);
      items.push({
        name: product.name,
        department: product.department,
        qty: 1 + Math.floor(random() * 3),
        price: product.price
      });
    }

    orders.push({ id: 'DC-' + (10001 + i), customer: customer.name, date: date.toISOString(), items: items });
  }
  return orders;
}

function loadOrders() {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDERS_KEY));
    if (Array.isArray(saved) && saved.length > 0) {
      return { orders: saved, isDemo: false };
    }
  } catch (e) {
    // storage not available, fall through to demo data
  }
  return { orders: makeDemoOrders(), isDemo: true };
}

/* ---------------------------------------------------------------------
   Calculations
   --------------------------------------------------------------------- */
function orderTotal(order) {
  let total = 0;
  for (let i = 0; i < order.items.length; i++) {
    total += order.items[i].qty * order.items[i].price;
  }
  return total;
}

// Orders whose date falls between start (included) and end (not included)
function ordersBetween(orders, start, end) {
  const list = [];
  for (let i = 0; i < orders.length; i++) {
    const time = new Date(orders[i].date).getTime();
    if (time >= start && time < end) list.push(orders[i]);
  }
  return list;
}

// Turn a plain object like { A: {..}, B: {..} } into a list, biggest first
function sortedList(map, sortKey) {
  const list = Object.keys(map).map(key => map[key]);
  list.sort((a, b) => b[sortKey] - a[sortKey]);
  return list;
}

function summarise(orders) {
  const products = {};
  const departments = {};
  const customers = {};
  let sales = 0;

  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    const total = orderTotal(order);
    const orderDate = new Date(order.date);
    sales += total;

    // customer totals
    if (!customers[order.customer]) {
      customers[order.customer] = { name: order.customer, spent: 0, orders: 0, last: orderDate };
    }
    const customer = customers[order.customer];
    customer.spent += total;
    customer.orders += 1;
    if (orderDate > customer.last) customer.last = orderDate;

    // product and department totals
    for (let n = 0; n < order.items.length; n++) {
      const item = order.items[n];
      const revenue = item.qty * item.price;

      if (!products[item.name]) {
        products[item.name] = { name: item.name, department: item.department, units: 0, revenue: 0 };
      }
      products[item.name].units += item.qty;
      products[item.name].revenue += revenue;

      if (!departments[item.department]) {
        departments[item.department] = { name: item.department, sales: 0 };
      }
      departments[item.department].sales += revenue;
    }
  }

  return {
    sales: sales,
    orderCount: orders.length,
    products: sortedList(products, 'revenue'),
    departments: sortedList(departments, 'sales'),
    customers: sortedList(customers, 'spent')
  };
}

// "+12.4% vs previous 30 days" as text, plus whether it went up or down
function compare(now, before) {
  if (before <= 0) return null;
  return ((now - before) / before) * 100;
}

// Split the orders into equal time slices so we can draw the trend line
function salesTrend(orders, start, end, slices) {
  const values = [];
  for (let i = 0; i < slices; i++) values.push(0);

  const sliceLength = (end - start) / slices;
  for (let i = 0; i < orders.length; i++) {
    const time = new Date(orders[i].date).getTime();
    let slot = Math.floor((time - start) / sliceLength);
    if (slot >= slices) slot = slices - 1;
    if (slot < 0) slot = 0;
    values[slot] += orderTotal(orders[i]);
  }
  return values;
}

/* ---------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------- */
const DEPT_COLOURS = ['#13ebf7', '#05ea05', '#ffff00', '#ff4444', '#ffffff', '#109121'];

// Count a number up from 0, once, so the figures "power on" when the page loads
function countUp(node, target, formatter) {
  if (reduceMotion) {
    node.textContent = formatter(target);
    return;
  }
  const duration = 900;
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = formatter(target * eased);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function showDelta(node, change, label) {
  node.classList.remove('up', 'down');
  if (change === null) {
    node.textContent = '';
    return;
  }
  const arrow = change >= 0 ? '\u25B2 ' : '\u25BC ';
  node.textContent = arrow + percent(Math.abs(change)) + ' vs ' + label;
  node.classList.add(change >= 0 ? 'up' : 'down');
}

function drawSparkline(values) {
  const svg = $('#sparkline');
  svg.textContent = '';
  if (values.length < 2) return;

  let max = 0;
  for (let i = 0; i < values.length; i++) if (values[i] > max) max = values[i];
  if (max === 0) return;

  const ns = 'http://www.w3.org/2000/svg';
  const points = [];
  for (let i = 0; i < values.length; i++) {
    const x = (i / (values.length - 1)) * 120;
    const y = 34 - (values[i] / max) * 30;
    points.push(x.toFixed(1) + ',' + y.toFixed(1));
  }

  const area = document.createElementNS(ns, 'polygon');
  area.setAttribute('class', 'spark-area');
  area.setAttribute('points', '0,36 ' + points.join(' ') + ' 120,36');
  svg.appendChild(area);

  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', points.join(' '));
  svg.appendChild(line);
}

function drawDonut(departments, total) {
  const donut = $('#donut');
  if (departments.length === 0 || total <= 0) {
    donut.style.background = 'conic-gradient(#333 0 100%)';
    $('#donutTop').textContent = '-';
    $('#donutPct').textContent = '';
    return;
  }

  const stops = [];
  let from = 0;
  for (let i = 0; i < departments.length; i++) {
    const share = (departments[i].sales / total) * 100;
    const colour = DEPT_COLOURS[i % DEPT_COLOURS.length];
    stops.push(colour + ' ' + from.toFixed(2) + '% ' + (from + share).toFixed(2) + '%');
    from += share;
  }
  donut.style.background = 'conic-gradient(' + stops.join(', ') + ')';

  $('#donutTop').textContent = departments[0].name.toUpperCase();
  $('#donutPct').textContent = percent((departments[0].sales / total) * 100);
  donut.setAttribute('aria-label', 'Top department: ' + departments[0].name + ', ' +
    percent((departments[0].sales / total) * 100) + ' of total sales');
}

// Table cell with a label (the label is shown on phones, where tables become cards)
function cell(label, className) {
  const td = el('td', className || '');
  td.setAttribute('data-label', label);
  return td;
}

function rankCell(position) {
  const td = el('td', 'rank-cell');
  td.appendChild(el('span', position === 1 ? 'rank first' : 'rank', String(position)));
  return td;
}

function emptyRow(body, columns, message) {
  const tr = el('tr', 'empty-row');
  const td = el('td', '', message);
  td.colSpan = columns;
  tr.appendChild(td);
  body.appendChild(tr);
}

function drawProducts(list, query) {
  const body = $('#productsBody');
  body.textContent = '';

  const rows = [];
  for (let i = 0; i < list.length; i++) {
    if (!query || list[i].name.toLowerCase().indexOf(query) !== -1) {
      rows.push({ item: list[i], position: i + 1 });
    }
  }
  const shown = rows.slice(0, query ? 50 : PRODUCT_COUNT);
  if (shown.length === 0) return emptyRow(body, 4, 'No products match your filter.');

  const topRevenue = list[0].revenue;
  for (let i = 0; i < shown.length; i++) {
    const p = shown[i].item;
    const tr = el('tr');
    tr.appendChild(rankCell(shown[i].position));

    const nameTd = cell('Product name', 'cell-name');
    nameTd.appendChild(document.createTextNode(p.name));
    nameTd.appendChild(el('span', 'cell-sub', p.department));
    const bar = el('span', 'bar');
    const fill = el('span');
    bar.appendChild(fill);
    nameTd.appendChild(bar);
    tr.appendChild(nameTd);

    tr.appendChild(cell('Units sold', 'num')).textContent = whole(p.units);

    const revTd = cell('Total revenue', 'num');
    revTd.appendChild(el('span', 'money', money(p.revenue)));
    tr.appendChild(revTd);

    body.appendChild(tr);

    // grow the bar after it is on the page so the transition plays
    const width = Math.max((p.revenue / topRevenue) * 100, 3);
    setTimeout(() => { fill.style.width = width + '%'; }, 30);
  }
}

function drawDepartments(list, total) {
  const body = $('#deptBody');
  body.textContent = '';
  if (list.length === 0) return emptyRow(body, 3, 'No sales in this period.');

  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    const share = total > 0 ? (d.sales / total) * 100 : 0;
    const tr = el('tr');

    const nameTd = cell('Department name', 'cell-name');
    const swatch = el('span', 'swatch');
    swatch.style.background = DEPT_COLOURS[i % DEPT_COLOURS.length];
    nameTd.appendChild(swatch);
    nameTd.appendChild(document.createTextNode(d.name));
    tr.appendChild(nameTd);

    const salesTd = cell('Total sales', 'num');
    salesTd.appendChild(el('span', 'money', money(d.sales)));
    tr.appendChild(salesTd);

    tr.appendChild(cell('% of total sales', 'num')).textContent = percent(share);
    body.appendChild(tr);
  }
}

function drawVip(list, query) {
  const body = $('#vipBody');
  body.textContent = '';

  const rows = [];
  for (let i = 0; i < list.length; i++) {
    if (!query || list[i].name.toLowerCase().indexOf(query) !== -1) {
      rows.push({ item: list[i], position: i + 1 });
    }
  }
  const shown = rows.slice(0, query ? 50 : VIP_COUNT);
  if (shown.length === 0) return emptyRow(body, 5, 'No customers match your filter.');

  for (let i = 0; i < shown.length; i++) {
    const c = shown[i].item;
    const tr = el('tr');
    tr.appendChild(rankCell(shown[i].position));

    const nameTd = cell('Customer name', 'cell-name');
    nameTd.appendChild(el('span', 'avatar', initials(c.name)));
    nameTd.appendChild(document.createTextNode(c.name));
    tr.appendChild(nameTd);

    const spentTd = cell('Total spent', 'num');
    spentTd.appendChild(el('span', 'money', money(c.spent)));
    tr.appendChild(spentTd);

    tr.appendChild(cell('Total orders', 'num')).textContent = whole(c.orders);

    const lastTd = cell('Last order', 'num');
    lastTd.appendChild(document.createTextNode(formatDate(c.last)));
    lastTd.appendChild(el('span', 'cell-sub', daysAgoText(c.last)));
    tr.appendChild(lastTd);

    body.appendChild(tr);
  }
}

/* ---------------------------------------------------------------------
   Putting it together
   --------------------------------------------------------------------- */
const loaded = loadOrders();
const allOrders = loaded.orders;
let currentDays = 30;     // 0 means "all time"
let currentSummary = null;

function dashboard() {
  const now = Date.now();
  let start = 0;
  if (currentDays > 0) {
    start = now - currentDays * ONE_DAY;
  } else {
    start = now;
    for (let i = 0; i < allOrders.length; i++) {
      const time = new Date(allOrders[i].date).getTime();
      if (time < start) start = time;
    }
  }
  const end = now + 1;

  const orders = ordersBetween(allOrders, start, end);
  const summary = summarise(orders);
  currentSummary = summary;

  // previous period of the same length, used for the up / down arrows
  let salesChange = null;
  let ordersChange = null;
  if (currentDays > 0) {
    const before = summarise(ordersBetween(allOrders, start - currentDays * ONE_DAY, start));
    salesChange = compare(summary.sales, before.sales);
    ordersChange = compare(summary.orderCount, before.orderCount);
  }
  const label = 'previous ' + currentDays + ' days';

  // Total sales
  countUp($('#kpiSales'), summary.sales, money);
  showDelta($('#kpiSalesDelta'), salesChange, label);
  drawSparkline(salesTrend(orders, start, end, 14));

  // Total orders
  countUp($('#kpiOrders'), summary.orderCount, whole);
  showDelta($('#kpiOrdersDelta'), ordersChange, label);
  const average = summary.orderCount > 0 ? summary.sales / summary.orderCount : 0;
  $('#kpiAvg').textContent = 'Average basket: ' + money(average);

  // Top department
  const topDept = summary.departments[0];
  if (topDept) {
    $('#kpiDept').textContent = topDept.name.toUpperCase();
    $('#kpiDeptShare').textContent = percent((topDept.sales / summary.sales) * 100) + ' of total sales';
    $('#kpiDeptSales').textContent = 'Sales: ' + money(topDept.sales);
  } else {
    $('#kpiDept').textContent = '-';
    $('#kpiDeptShare').textContent = '';
    $('#kpiDeptSales').textContent = 'No sales in this period';
  }

  // VIP customers (top spenders added together)
  const vips = summary.customers.slice(0, VIP_COUNT);
  let vipSpent = 0;
  for (let i = 0; i < vips.length; i++) vipSpent += vips[i].spent;
  countUp($('#kpiVip'), vipSpent, money);
  $('#kpiVipShare').textContent = summary.sales > 0
    ? 'Top ' + vips.length + ' = ' + percent((vipSpent / summary.sales) * 100) + ' of total sales'
    : '';
  $('#kpiVipTop').textContent = vips.length > 0
    ? 'Top spender: ' + vips[0].name
    : 'Top spender: -';

  // Tables and chart
  drawDonut(summary.departments, summary.sales);
  drawDepartments(summary.departments, summary.sales);
  drawLists();

  $('#updatedAt').textContent = 'Updated ' + new Date().toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
}

// Products and VIP tables are redrawn on their own when the filter box changes
function drawLists() {
  const query = $('#google').value.trim().toLowerCase();
  drawProducts(currentSummary.products, query);
  drawVip(currentSummary.customers, query);
}

/* ---------------------------------------------------------------------
   Controls: range buttons, filter box, refresh, export
   --------------------------------------------------------------------- */
$$('.range-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentDays = parseInt(btn.dataset.days, 10);
    $$('.range-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    dashboard();
  });
});

$('#google').addEventListener('input', drawLists);
$('#searchForm').addEventListener('submit', e => {
  e.preventDefault();
  drawLists();
  $('#products').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
});

$('#refreshLink').addEventListener('click', e => {
  e.preventDefault();
  const link = e.currentTarget;
  link.classList.remove('spin');
  void link.offsetWidth;          // restarts the spin animation
  link.classList.add('spin');
  dashboard();
  toast('Dashboard refreshed');
});

// Export report: downloads a CSV file you can open in Excel
function csvText(value) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

$('#book').addEventListener('click', () => {
  if (!currentSummary) return;
  const s = currentSummary;
  const lines = [];

  lines.push('Dis-Chem Online admin report');
  lines.push('Total sales,' + s.sales.toFixed(2));
  lines.push('Total orders,' + s.orderCount);
  lines.push('');
  lines.push('TOP SELLING PRODUCTS');
  lines.push('Product name,Units sold,Total revenue');
  for (let i = 0; i < Math.min(PRODUCT_COUNT, s.products.length); i++) {
    lines.push(csvText(s.products[i].name) + ',' + s.products[i].units + ',' + s.products[i].revenue.toFixed(2));
  }
  lines.push('');
  lines.push('TOP PERFORMING DEPARTMENTS');
  lines.push('Department name,Total sales,% of total sales');
  for (let i = 0; i < s.departments.length; i++) {
    const share = s.sales > 0 ? (s.departments[i].sales / s.sales) * 100 : 0;
    lines.push(csvText(s.departments[i].name) + ',' + s.departments[i].sales.toFixed(2) + ',' + share.toFixed(1));
  }
  lines.push('');
  lines.push('VIP CUSTOMERS');
  lines.push('Customer name,Total spent,Total orders,Last order');
  for (let i = 0; i < Math.min(VIP_COUNT, s.customers.length); i++) {
    const c = s.customers[i];
    lines.push(csvText(c.name) + ',' + c.spent.toFixed(2) + ',' + c.orders + ',' + c.last.toISOString().slice(0, 10));
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dischem-admin-report.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  toast('Report downloaded');
});

/* ---------------------------------------------------------------------
   Menu, back to top, footer year (same behaviour as Home.js)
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
// tapping a menu link on a phone closes the menu
$$('#navList a').forEach(a => a.addEventListener('click', closeNav));
window.addEventListener('resize', () => {
  if (window.innerWidth > 900) closeNav();
});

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
    if (e.key === 'Escape') closeNav();
  });
})();

/* ---------------------------------------------------------------------
   Start
   --------------------------------------------------------------------- */
$('#dataBadge').textContent = loaded.isDemo ? 'DEMO DATA' : 'LIVE DATA';
dashboard();
if (loaded.isDemo) toast('Showing demo data. Save orders to "dischemOrders" to see real figures.');
