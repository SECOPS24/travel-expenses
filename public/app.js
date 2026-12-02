'use strict';

const STORE_KEY = 'travel-expenses-v1';
const $ = (id) => document.getElementById(id);

let state = { trips: [], current: null };

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.trips)) state = parsed;
    }
  } catch {
    /* storage unavailable or corrupt: start empty */
  }
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota/privacy-mode errors */
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const money = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function currentTrip() {
  return state.trips.find((t) => t.id === state.current) || null;
}

function render() {
  const sel = $('trip-select');
  sel.replaceChildren();
  for (const t of state.trips) {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.name;
    sel.appendChild(o);
  }
  if (!currentTrip() && state.trips.length) state.current = state.trips[0].id;
  sel.value = state.current || '';

  const trip = currentTrip();
  $('expense-card').hidden = !trip;
  $('trip-delete').hidden = !trip;
  $('export').disabled = !trip || trip.expenses.length === 0;

  const rows = $('rows');
  rows.replaceChildren();
  const expenses = trip ? [...trip.expenses].sort((a, b) => b.date.localeCompare(a.date)) : [];
  $('empty').hidden = expenses.length > 0;

  for (const e of expenses) {
    const tr = document.createElement('tr');
    for (const text of [e.date, e.category, e.note]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    }
    const amt = document.createElement('td');
    amt.className = 'num';
    amt.textContent = money(e.amount);
    tr.appendChild(amt);

    const act = document.createElement('td');
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'link';
    del.textContent = 'Remove';
    del.addEventListener('click', () => {
      trip.expenses = trip.expenses.filter((x) => x.id !== e.id);
      save();
      render();
    });
    act.appendChild(del);
    tr.appendChild(act);
    rows.appendChild(tr);
  }

  const totals = {};
  let sum = 0;
  for (const e of expenses) {
    totals[e.category] = (totals[e.category] || 0) + e.amount;
    sum += e.amount;
  }
  $('total').textContent = money(sum);
  const list = $('by-category');
  list.replaceChildren();
  for (const [cat, amount] of Object.entries(totals).sort((a, b) => b[1] - a[1])) {
    const li = document.createElement('li');
    const a = document.createElement('span');
    a.textContent = cat;
    const b = document.createElement('span');
    b.textContent = money(amount);
    li.append(a, b);
    list.appendChild(li);
  }
}

// CSV cells starting with = + - @ are prefixed so spreadsheets don't run them as formulas.
function csvCell(value) {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function exportCsv() {
  const trip = currentTrip();
  if (!trip) return;
  const lines = [['Date', 'Category', 'Note', 'Amount USD'].map(csvCell).join(',')];
  for (const e of trip.expenses) {
    lines.push([e.date, e.category, e.note, e.amount.toFixed(2)].map(csvCell).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = trip.name.replace(/[^A-Za-z0-9_-]+/g, '_') + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

$('trip-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const name = $('trip-name').value.trim();
  if (!name) return;
  const trip = { id: uid(), name, expenses: [] };
  state.trips.push(trip);
  state.current = trip.id;
  $('trip-name').value = '';
  save();
  render();
});

$('trip-select').addEventListener('change', (ev) => {
  state.current = ev.target.value;
  save();
  render();
});

$('trip-delete').addEventListener('click', () => {
  const trip = currentTrip();
  if (!trip || !confirm('Delete "' + trip.name + '" and all its expenses?')) return;
  state.trips = state.trips.filter((t) => t.id !== trip.id);
  state.current = state.trips.length ? state.trips[0].id : null;
  save();
  render();
});

$('expense-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const trip = currentTrip();
  const amount = Math.round(parseFloat($('e-amount').value) * 100) / 100;
  if (!trip || !Number.isFinite(amount) || amount <= 0) return;
  trip.expenses.push({
    id: uid(),
    date: $('e-date').value,
    category: $('e-category').value,
    amount,
    note: $('e-note').value.trim(),
  });
  $('e-amount').value = '';
  $('e-note').value = '';
  save();
  render();
});

$('export').addEventListener('click', exportCsv);

$('e-date').valueAsDate = new Date();
load();
render();
