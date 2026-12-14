#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { parseArgs } from 'node:util';
import { checkDisclosure } from '../src/disclosure.js';
import { scanTrackers } from '../src/trackers.js';
import { findIdentifiers } from '../src/identifiers.js';
import { addRequest, closeRequest, listRequests } from '../src/requests.js';
import { parseCsv, reconcile } from '../src/reconcile.js';

const USAGE = `ick - not legal advice
  ick disclosure <file|dir>
  ick trackers <dir> [--own-host example.in]
  ick pii <file|dir>
  ick requests add --type access --ref TICKET-1 --days N [--received YYYY-MM-DD]
  ick requests close --id 1 [--date YYYY-MM-DD]
  ick requests list
      (all requests commands: [--log data-requests.json])
  ick reconcile <clicks.csv> <orders.csv> [--key asin] [--clicks-col clicks] [--orders-col orders]
  ick rules`;

const read = (p) => readFileSync(p, 'utf8');
function walk(path, exts) {
  if (!statSync(path).isDirectory()) return [{ path, name: path.replaceAll('\\', '/') }];
  return readdirSync(path, { recursive: true })
    .filter((f) => exts.includes(extname(f).toLowerCase()) && !/(^|[\\/])(node_modules|\.git)[\\/]/.test(f))
    .sort()
    .map((f) => ({ path: join(path, f), name: relative(path, join(path, f)).replaceAll('\\', '/') }));
}

function main() {
  const text = { type: 'string' };
  const { values: o, positionals: [cmd, a, b] } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(['own-host', 'type', 'ref', 'days', 'received', 'id', 'date', 'log', 'key', 'clicks-col', 'orders-col'].map((k) => [k, text])),
  });
  const today = new Date().toLocaleDateString('en-CA');

  if (cmd === 'disclosure' && a) {
    let errors = 0;
    for (const f of walk(a, ['.html', '.htm', '.md'])) {
      const r = checkDisclosure(read(f.path), { markdown: /\.md$/i.test(f.path) });
      console.log(`${f.name}: ${r.links} Amazon link(s), ${r.findings.length} finding(s)`);
      for (const x of r.findings) console.log(`  ${x.level.toUpperCase()} ${x.rule}${x.line ? ` line ${x.line}` : ''}: ${x.message}`);
      errors += r.findings.filter((x) => x.level === 'error').length;
    }
    return errors ? 1 : 0;
  }
  if (cmd === 'trackers' && a) {
    const files = walk(a, ['.html', '.htm']).map((f) => ({ name: f.name, content: read(f.path) }));
    console.log(JSON.stringify(scanTrackers(files, { ownHost: o['own-host'] }), null, 2));
    return 0;
  }
  if (cmd === 'pii' && a) {
    let count = 0;
    for (const f of walk(a, ['.html', '.htm', '.md', '.txt', '.csv', '.json', '.log'])) {
      for (const x of findIdentifiers(read(f.path))) { console.log(`${f.name}:${x.line} ${x.type} ${x.masked}`); count++; }
    }
    console.log(`${count} possible identifier(s)`);
    return count ? 1 : 0;
  }
  if (cmd === 'requests' && ['add', 'close', 'list'].includes(a)) {
    const file = o.log ?? 'data-requests.json';
    const log = existsSync(file) ? JSON.parse(read(file)) : [];
    if (a === 'list') {
      console.table(listRequests(log, today), ['id', 'type', 'ref', 'received', 'due', 'daysLeft', 'status']);
      return 0;
    }
    const entry = a === 'add'
      ? addRequest(log, { type: o.type, ref: o.ref, received: o.received ?? today, days: Number(o.days) })
      : closeRequest(log, Number(o.id), o.date ?? today);
    writeFileSync(file, JSON.stringify(log, null, 2) + '\n');
    console.log(`#${entry.id} ${entry.type} ${entry.ref}: due ${entry.due}${entry.closed ? `, closed ${entry.closed}` : ''}`);
    return 0;
  }
  if (cmd === 'reconcile' && a && b) {
    console.table(reconcile(parseCsv(read(a)), parseCsv(read(b)), { key: o.key, clicksCol: o['clicks-col'], ordersCol: o['orders-col'] }));
    return 0;
  }
  if (cmd === 'rules') {
    const pack = JSON.parse(read(new URL('../rules/in.json', import.meta.url)));
    console.log(`Rule pack ${pack.version} (not legal advice)`);
    for (const r of pack.rules) console.log(`${r.status.padEnd(10)} ${r.id}  ${r.source.url}`);
    return 0;
  }
  console.log(USAGE);
  return cmd ? 2 : 0;
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 2;
}
