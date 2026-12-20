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

const MAJOR = { B: "1B", "F#": "2B", Gb: "2B", Db: "3B", "C#": "3B", Ab: "4B", "G#": "4B", Eb: "5B", "D#": "5B", Bb: "6B", "A#": "6B", F: "7B", C: "8B", G: "9B", D: "10B", A: "11B", E: "12B" };
const MINOR = { "G#": "1A", Ab: "1A", "D#": "2A", Eb: "2A", "A#": "3A", Bb: "3A", F: "4A", C: "5A", G: "6A", D: "7A", A: "8A", E: "9A", B: "10A", "F#": "11A", Gb: "11A", "C#": "12A", Db: "12A" };

/**
 * Convert a key name like "Em", "F#m", "Bb", "C minor" to Camelot ("9A").
 * Returns null if it can't be parsed.
 */
export function keyNameToCamelot(name) {
  if (!name) return null;
  const s = String(name).trim().replace(/♯/g, "#").replace(/♭/g, "b");
  const m = /^([A-Ga-g])([#b]?)\s*(m|min|minor|maj|major)?$/.exec(s);
  if (!m) return null;
  const root = m[1].toUpperCase() + m[2];
  const minor = m[3] && /^m(in|inor)?$/.test(m[3]) && m[3] !== "maj" && m[3] !== "major";
  return (minor ? MINOR : MAJOR)[root] ?? null;
}
