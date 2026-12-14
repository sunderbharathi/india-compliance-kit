export function parseCsv(text) {
  const rows = [[]];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (s[i + 1] === '"') field += s[++i];
      else quoted = false;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { rows.at(-1).push(field); field = ''; }
    else if (c === '\n') { rows.at(-1).push(field); field = ''; rows.push([]); }
    else if (c !== '\r') field += c;
  }
  rows.at(-1).push(field);
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!head) throw new Error('Empty CSV');
  const names = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(names.map((h, i) => [h, (r[i] ?? '').trim()])));
}

function total(rows, key, col, label) {
  const sums = new Map();
  for (const row of rows) {
    for (const c of [key, col]) if (!(c in row)) throw new Error(`${label} CSV has no "${c}" column`);
    const n = Number(row[col].replace(/,/g, ''));
    if (!Number.isFinite(n)) throw new Error(`${label} CSV: "${row[col]}" is not a number`);
    sums.set(row[key], (sums.get(row[key]) ?? 0) + n);
  }
  return sums;
}

export function reconcile(clickRows, orderRows, { key = 'asin', clicksCol = 'clicks', ordersCol = 'orders' } = {}) {
  const clicks = total(clickRows, key, clicksCol, 'Clicks');
  const orders = total(orderRows, key, ordersCol, 'Orders');
  return [...new Set([...clicks.keys(), ...orders.keys()])].sort().map((k) => {
    const c = clicks.get(k) ?? 0;
    const o = orders.get(k) ?? 0;
    const note = o > c ? 'more orders than clicks' : c && !o ? 'clicks, no orders' : '';
    return { [key]: k, clicks: c, orders: o, conversion: c ? `${((o / c) * 100).toFixed(1)}%` : 'n/a', note };
  });
}
