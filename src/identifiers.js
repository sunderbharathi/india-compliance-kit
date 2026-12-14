// Verhoeff tables are generated from the dihedral group D5.
const mul = (a, b) => {
  if (a < 5) return b < 5 ? (a + b) % 5 : 5 + ((a + b) % 5);
  return b < 5 ? 5 + ((a - b) % 5) : (a - b + 5) % 5;
};
const PERM = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
for (let i = 1; i < 8; i++) PERM.push(PERM[i - 1].map((d) => [1, 5, 7, 6, 2, 8, 3, 0, 9, 4][d]));

export function verhoeffValid(digits) {
  return [...digits].reverse().reduce((c, d, i) => mul(c, PERM[i % 8][Number(d)]), 0) === 0;
}

const mask = (value, keep) => 'X'.repeat(value.length - keep) + value.slice(-keep);

const KINDS = [
  { type: 'aadhaar', re: /(?<![\w+])(?<!\d[ -])[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?![ -]?\d)(?!\w)/g, ok: verhoeffValid, keep: 4 },
  { type: 'pan', re: /(?<![A-Za-z0-9])[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/g, keep: 2 },
  { type: 'mobile', re: /(?<![\w+])(?:\+91[ -]?|91[ -]|0)?[6-9]\d{4}[ -]?\d{5}(?!\w)/g, keep: 2, digits: 10 },
];

// Returns masked values only; raw matches never leave this function.
export function findIdentifiers(text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    for (const { type, re, ok, keep, digits } of KINDS) {
      for (const m of line.matchAll(re)) {
        let value = m[0].replace(/[ -]/g, '');
        if (digits) value = value.slice(-digits);
        if (!ok || ok(value)) out.push({ type, line: i + 1, masked: mask(value, keep) });
      }
    }
  });
  return out;
}
