// Measures how many songs in data/coverage-songs.json each source can give BPM + key for.
// Run it on your own machine (it needs internet):
//   node scripts/coverage-test.js                       # Deezer only (no key needed)
//   GETSONGBPM_KEY=yourkey node scripts/coverage-test.js  # Deezer + GetSongBPM
//
// NOTE: written from the providers' docs and not yet run against the live APIs,
// so endpoint or field names may need small fixes. Errors are printed, not hidden.
import { readFileSync } from "node:fs";
import { keyNameToCamelot } from "../src/camelot.js";

const songs = JSON.parse(readFileSync(new URL("../data/coverage-songs.json", import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = new Map();
const noteError = (src, msg) => errors.set(`${src}: ${msg}`, (errors.get(`${src}: ${msg}`) ?? 0) + 1);

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Deezer: free, no key. Has `bpm` on track objects (0 when unknown). No key/energy.
async function deezer({ title, artist }) {
  const q = encodeURIComponent(`artist:"${artist}" track:"${title}"`);
  const search = await getJson(`https://api.deezer.com/search?q=${q}&limit=1`);
  const hit = search.data?.[0];
  if (!hit) return { found: false };
  const track = await getJson(`https://api.deezer.com/track/${hit.id}`);
  return { found: true, bpm: track.bpm > 0 ? track.bpm : null, key: null };
}

// GetSongBPM: needs a free API key (and a backlink to them on your site).
async function getsongbpm({ title, artist }, key) {
  const lookup = encodeURIComponent(`song:${title} artist:${artist}`);
  const search = await getJson(`https://api.getsongbpm.com/search/?api_key=${key}&type=both&lookup=${lookup}`);
  const hit = Array.isArray(search.search) ? search.search[0] : null;
  if (!hit) return { found: false };
  const song = (await getJson(`https://api.getsongbpm.com/song/?api_key=${key}&id=${hit.id}`)).song ?? {};
  const bpm = Number(song.tempo) || null;
  const camelot = keyNameToCamelot(song.key_of);
  return { found: true, bpm, key: camelot };
}

const sources = [{ name: "Deezer", run: (s) => deezer(s) }];
if (process.env.GETSONGBPM_KEY) {
  sources.push({ name: "GetSongBPM", run: (s) => getsongbpm(s, process.env.GETSONGBPM_KEY) });
} else {
  console.log("GETSONGBPM_KEY not set, skipping GetSongBPM.\n");
}

for (const src of sources) {
  let found = 0, bpm = 0, key = 0, both = 0;
  for (const song of songs) {
    try {
      const r = await src.run(song);
      if (r.found) found++;
      if (r.bpm) bpm++;
      if (r.key) key++;
      if (r.bpm && r.key) both++;
    } catch (e) {
      noteError(src.name, e.message);
    }
    await sleep(350); // stay well under rate limits
  }
  const pct = (n) => `${n}/${songs.length} (${Math.round((n / songs.length) * 100)}%)`;
  console.log(`${src.name}\n  song found: ${pct(found)}\n  has BPM:    ${pct(bpm)}\n  has key:    ${pct(key)}\n  BPM + key:  ${pct(both)}\n`);
}

if (errors.size) {
  console.log("Errors:");
  for (const [msg, n] of errors) console.log(`  ${n}x ${msg}`);
}
