// Drafts a data map from static HTML. It only sees what is written in the files.
const VENDORS = [
  ['Google Analytics / gtag', 'analytics', /googletagmanager\.com\/gtag|google-analytics\.com|\bgtag\s*\(/i],
  ['Google Tag Manager', 'tag manager', /googletagmanager\.com\/(?:gtm\.js|ns\.html)/i],
  ['Google AdSense', 'advertising', /googlesyndication\.com|doubleclick\.net/i],
  ['Meta Pixel', 'advertising', /connect\.facebook\.net|\bfbq\s*\(/i],
  ['Microsoft Clarity', 'session analytics', /clarity\.ms/i],
  ['Hotjar', 'session analytics', /hotjar\.com/i],
  ['YouTube embed', 'embedded media', /youtube\.com\/embed|youtube-nocookie\.com/i],
  ['Google Fonts', 'fonts', /fonts\.(?:googleapis|gstatic)\.com/i],
  ['First-party cookie write', 'cookie', /document\.cookie\s*=/i],
  ['Browser storage write', 'storage', /(?:local|session)Storage\.setItem/i],
  ['Form (may collect data)', 'form', /<form\b/i],
];

export function scanTrackers(files, { ownHost } = {}) {
  const map = new Map();
  const hit = (name, category, file) => {
    if (!map.has(name)) map.set(name, { name, category, files: new Set() });
    map.get(name).files.add(file);
  };
  for (const { name: file, content } of files) {
    const html = content.replace(/<!--[\s\S]*?-->/g, '');
    for (const [name, category, re] of VENDORS) if (re.test(html)) hit(name, category, file);
    for (const m of html.matchAll(/<(?:script|img|iframe|link)\b[^>]*?\s(?:src|href)\s*=\s*["']((?:https?:)?\/\/[^"']+)["'][^>]*>/gi)) {
      if (/^<link/i.test(m[0]) && !/rel\s*=\s*["']?(?:stylesheet|preconnect|preload|dns-prefetch)/i.test(m[0])) continue;
      let host;
      try { host = new URL(m[1], 'https://x.invalid').hostname; } catch { continue; }
      if (host !== ownHost && !VENDORS.some(([, , re]) => re.test(m[1]))) hit(host, 'third-party request', file);
    }
  }
  return [...map.values()].map((e) => ({
    ...e,
    files: [...e.files].sort(),
    dataCollected: 'TODO: confirm with vendor docs and browser devtools',
    purpose: 'TODO',
    retention: 'TODO',
  }));
}
