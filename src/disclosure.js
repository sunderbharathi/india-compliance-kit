// Offsets are preserved: hidden parts are blanked, not removed, so positions stay comparable.
const blank = (s) => s.replace(/[^\n]/g, ' ');

const AMAZON = /^(?:www\.|smile\.)?amazon\.in$/i;
const SHORT = /^(?:www\.)?(?:amzn\.to|amzn\.in)$/i;
const EXACT = /As\s+an\s+Amazon\s+Associate\s+I\s+earn\s+from\s+qualifying\s+purchases/i;
const DISCLOSURE = [
  EXACT,
  /affiliate\s+(?:links?|disclosure|commissions?)/i,
  /(?:we|i)\s+(?:may\s+)?(?:earn|receive|get)\s+(?:a\s+)?(?:small\s+)?commission/i,
  /\(paid\s+link\)|#ad\b|#sponsored\b|#paidpartnership\b/i,
];

export function checkDisclosure(source, { markdown = false } = {}) {
  let text = source.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, blank);
  if (markdown) text = text.replace(/^(```|~~~)[\s\S]*?^\1|`[^`\n]*`/gm, blank);

  const links = [];
  const add = (url, index, rel) => {
    let u;
    try { u = new URL(url.replace(/&amp;/g, '&'), 'https://relative.invalid'); } catch { return; }
    const short = SHORT.test(u.hostname);
    if (short || AMAZON.test(u.hostname)) links.push({ url, index, rel, short, tag: u.searchParams.get('tag') });
  };
  for (const m of text.matchAll(/<a\b[^>]*>/gi)) {
    const attr = (n) => m[0].match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((v) => v !== undefined);
    const href = attr('href');
    if (href) add(href, m.index, (attr('rel') ?? '').toLowerCase().split(/\s+/));
  }
  if (markdown) {
    // [text](url), [ref]: url, <url> and bare URLs. None of these can carry rel.
    const outsideHtml = text.replace(/<a\b[^>]*>/gi, blank);
    for (const m of outsideHtml.matchAll(/https?:\/\/[^\s<>()\[\]"']+/g)) add(m[0].replace(/[.,;:!?]+$/, ''), m.index, null);
  }
  links.sort((a, b) => a.index - b.index);

  const visible = text.replace(/<[^>]*>/g, blank).replace(/&nbsp;/g, '      ');
  const found = DISCLOSURE.map((re) => visible.search(re)).filter((i) => i >= 0);
  const at = found.length ? Math.min(...found) : -1;

  const findings = [];
  const report = (rule, level, message, index) =>
    findings.push({ rule, level, message, line: index === undefined ? undefined : source.slice(0, index).split('\n').length });

  if (links.length) {
    if (at < 0) report('ASCI-DISCLOSURE-UPFRONT', 'error', 'No affiliate disclosure found');
    else if (at > links[0].index) report('ASCI-DISCLOSURE-UPFRONT', 'error', 'Disclosure appears after the first Amazon link', links[0].index);
    if (!EXACT.test(visible)) report('AMZ-STATEMENT', 'warn', 'Amazon statement not found (it may be elsewhere on your site)');
  }
  for (const l of links) {
    if (l.short) report('AMZ-TAGGED-LINK', 'warn', `Short link, tag cannot be checked offline: ${l.url}`, l.index);
    else if (!l.tag) report('AMZ-TAGGED-LINK', 'error', `Amazon link without tag=: ${l.url}`, l.index);
    if (l.rel === null) report('GOOGLE-REL-SPONSORED', 'info', `Markdown link, check rel in the built HTML: ${l.url}`, l.index);
    else if (!l.rel.includes('sponsored')) report('GOOGLE-REL-SPONSORED', l.rel.includes('nofollow') ? 'warn' : 'error', `Link lacks rel="sponsored": ${l.url}`, l.index);
  }
  return { links: links.length, findings };
}
