// Generates data/tracks.json: FICTIONAL placeholder tracks with random key/BPM/energy.
// This is only for developing the matching flow. Replace with a real data source later.
import { writeFileSync } from "node:fs";

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

const w1 = ["Neon", "Midnight", "Velvet", "Golden", "Static", "Lunar", "Electric", "Hollow", "Crimson", "Glass", "Wild", "Silent", "Chrome", "Paper", "Solar"];
const w2 = ["Skyline", "Pulse", "Horizon", "Echo", "Drift", "Fever", "Circuit", "Bloom", "Tide", "Runway", "Signal", "Mirage", "Engine", "Garden", "Voltage"];
const artists = ["Nova Kidd", "The Afterglows", "DJ Marlow", "Sunday Static", "Ora Vance", "Kilo & Keys", "Mina Park", "The Low Tide", "Rex Halloway", "Juno Fields"];

// [genre, minBPM, maxBPM, minEnergy, maxEnergy, count]
const genres = [
  ["House", 120, 128, 5, 9, 28],
  ["Hip-Hop", 85, 100, 4, 8, 22],
  ["Pop", 100, 118, 4, 8, 22],
  ["Drum & Bass", 170, 176, 7, 10, 12],
];

const tracks = [];
const seen = new Set();
let id = 1;
for (const [genre, bLo, bHi, eLo, eHi, count] of genres) {
  for (let i = 0; i < count; i++) {
    let title;
    do { title = `${pick(w1)} ${pick(w2)}`; } while (seen.has(title));
    seen.add(title);
    tracks.push({
      id: id++,
      title,
      artist: pick(artists),
      genre,
      bpm: int(bLo, bHi),
      key: `${int(1, 12)}${pick(["A", "B"])}`,
      energy: int(eLo, eHi),
    });
  }
}
writeFileSync(new URL("../data/tracks.json", import.meta.url), JSON.stringify(tracks, null, 2));
console.log(`Wrote ${tracks.length} placeholder tracks`);
