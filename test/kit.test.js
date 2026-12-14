// Every identifier below is synthetic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkDisclosure } from '../src/disclosure.js';
import { scanTrackers } from '../src/trackers.js';
import { findIdentifiers, verhoeffValid } from '../src/identifiers.js';
import { addRequest, closeRequest, listRequests } from '../src/requests.js';
import { parseCsv, reconcile } from '../src/reconcile.js';

const STATEMENT = '<p>As an <b>Amazon</b> Associate I earn from qualifying purchases.</p>';
const LINK = '<a href="https://www.amazon.in/dp/B000000000?tag=example-21" rel="nofollow sponsored">x</a>';
const rules = (r) => r.findings.map((f) => f.rule);

test('clean page passes', () => {
  assert.deepEqual(checkDisclosure(STATEMENT + LINK), { links: 1, findings: [] });
});
test('late, hidden or missing disclosure fails', () => {
  for (const page of [LINK + STATEMENT, `<!-- ${STATEMENT} -->${LINK}`, LINK]) {
    assert.ok(rules(checkDisclosure(page)).includes('ASCI-DISCLOSURE-UPFRONT'));
  }
});
test('missing tag and rel are errors; lookalike hosts are ignored', () => {
  const r = checkDisclosure(`${STATEMENT}<a href='https://amazon.in/dp/1'>a</a><a href="https://amazon.in.example.com/">b</a>`);
  assert.equal(r.links, 1);
  assert.deepEqual(rules(r), ['AMZ-TAGGED-LINK', 'GOOGLE-REL-SPONSORED']);
});
test('nofollow without sponsored is only a warning', () => {
  const r = checkDisclosure(STATEMENT + LINK.replace('nofollow sponsored', 'nofollow'));
  assert.deepEqual(r.findings.map((f) => f.level), ['warn']);
});
test('markdown links, code fences and short links', () => {
  const md = '(paid link)\n\n[a](https://www.amazon.in/dp/1?tag=example-21) https://amzn.to/abc.\n```\nhttps://amazon.in/dp/2\n```\n';
  const r = checkDisclosure(md, { markdown: true });
  assert.equal(r.links, 2);
  assert.ok(r.findings.every((f) => f.level !== 'error'));
});
test('tracker scan', () => {
  const content = '<script src="https://www.googletagmanager.com/gtag/js?id=G-TEST"></script><img src="//cdn.example.org/a.png"><!-- fbq( -->';
  const names = scanTrackers([{ name: 'i.html', content }]).map((e) => e.name);
  assert.deepEqual(names, ['Google Analytics / gtag', 'cdn.example.org']);
});
test('Verhoeff', () => {
  assert.equal(verhoeffValid('2363'), true); // textbook example: 236 has check digit 3
  assert.equal(verhoeffValid('234123412346'), true);
  assert.equal(verhoeffValid('234123412345'), false);
});
test('identifiers are found and masked', () => {
  const out = findIdentifiers('id 2341 2341 2346\npan ABCPE1234F call +91 99999 99999\nbad 2341 2341 2345 order 123456789012');
  assert.deepEqual(out.map((x) => `${x.line} ${x.type} ${x.masked}`), [
    '1 aadhaar XXXXXXXX2346', '2 pan XXXXXXXX4F', '2 mobile XXXXXXXX99',
  ]);
});
test('request log', () => {
  const log = [];
  assert.equal(addRequest(log, { type: 'erasure', ref: 'T1', received: '2026-12-25', days: 10 }).due, '2027-01-04');
  assert.equal(listRequests(log, '2027-01-05')[0].status, 'OVERDUE');
  closeRequest(log, 1, '2027-01-04');
  assert.equal(listRequests(log, '2027-02-01')[0].status, 'closed');
  assert.throws(() => addRequest(log, { type: 'a', ref: 'b', received: '2026-02-30', days: 1 }));
  assert.throws(() => addRequest(log, { type: 'a', ref: 'b', received: '2026-02-01', days: NaN }));
});
test('reconcile', () => {
  const rows = reconcile(parseCsv('﻿asin,clicks\r\nA,10\r\nA,"1,000"\r\n'), parseCsv('asin,orders\nA,5\nB,1\n'));
  assert.deepEqual(rows.map((r) => [r.asin, r.clicks, r.orders, r.note]), [['A', 1010, 5, ''], ['B', 0, 1, 'more orders than clicks']]);
  assert.throws(() => reconcile(parseCsv('id\n1'), [], {}), /no "asin" column/);
});
test('rule pack: verified rules have https sources and quotes', () => {
  const pack = JSON.parse(readFileSync(new URL('../rules/in.json', import.meta.url), 'utf8'));
  for (const r of pack.rules) {
    assert.ok(r.source.url.startsWith('https://'), r.id);
    if (r.status === 'verified') assert.ok(r.source.quote && r.source.accessed, r.id);
    else assert.equal(r.status, 'unverified');
  }
});
test('CLI exit codes', () => {
  const cli = fileURLToPath(new URL('../bin/ick.js', import.meta.url));
  const page = fileURLToPath(new URL('../examples/site/bad.html', import.meta.url));
  assert.throws(() => execFileSync(process.execPath, [cli, 'disclosure', page], { stdio: 'pipe' }), (e) => e.status === 1);
});
