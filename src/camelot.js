// Camelot wheel helpers. Keys look like "8A" (minor) or "9B" (major).

export function parseCamelot(code) {
  const m = /^(\d{1,2})([AB])$/.exec(String(code).trim().toUpperCase());
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 1 || n > 12) return null;
  return { n, letter: m[2] };
}

// Signed steps going up the wheel from a to b, in 0..11.
const up = (a, b) => (((b - a) % 12) + 12) % 12;

/**
 * How well does key `b` follow key `a`?
 * Returns { score: 0..1, label }. Score 0 means "avoid".
 */
export function keyCompat(a, b) {
  const A = parseCamelot(a);
  const B = parseCamelot(b);
  if (!A || !B) return { score: 0, label: "unknown key" };

  const steps = up(A.n, B.n);
  const sameLetter = A.letter === B.letter;

  if (steps === 0 && sameLetter) return { score: 1, label: "same key" };
  if (steps === 0) return { score: 0.9, label: "relative major/minor" };
  if (sameLetter && steps === 1) return { score: 0.85, label: "one step up the wheel" };
  if (sameLetter && steps === 11) return { score: 0.85, label: "one step down the wheel" };
  if (sameLetter && steps === 2) return { score: 0.5, label: "two steps up (energy lift)" };
  if (sameLetter && steps === 7) return { score: 0.45, label: "+7 energy boost" };
  if (!sameLetter && (steps === 1 || steps === 11)) return { score: 0.4, label: "diagonal move" };
  return { score: 0, label: "clashing keys" };
}
