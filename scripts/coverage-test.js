// Measures how many songs in data/coverage-songs.json each source can give BPM + key for.
// Needs internet. Takes about a minute (MusicBrainz allows one request per second):
//   npm run coverage                                 # Deezer, ReccoBeats, AcousticBrainz (no keys needed)
//   GETSONGBPM_KEY=yourkey npm run coverage          # also GetSongBPM
//   npm run coverage -- --details                    # also print each song's values
//
// How songs are looked up:
//   Deezer         search by artist + title, then /track/{id} for bpm
//   ReccoBeats     by ISRC, taken from the Deezer match (no Spotify needed)
//   AcousticBrainz by MusicBrainz recording ID, from a MusicBrainz search
//   GetSongBPM     search by artist + title. NOT yet run with a real key.
// A failed request is reported as "lookup failed", never counted as "not covered".
import { readFileSync } from "node:fs";
import { keyCompat, keyNameToCamelot } from "../src/camelot.js";
import { bestMatches } from "./song-match.js";

const songs = JSON.parse(readFileSync(new URL("../data/coverage-songs.json", import.meta.url)));
const details = process.argv.includes("--details");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Minimum gap between request starts, per host.
const GAP_MS = {
  "api.deezer.com": 130, // limit: 50 per 5 s
  "api.reccobeats.com": 500, // limit undocumented
  "musicbrainz.org": 1100, // limit: 1 per second
  "acousticbrainz.org": 1100, // limit: 10 per 10 s
  "api.getsong.co": 350, // limit: 3,000 per hour
};
const nextSlot = new Map();

async function getJson(url) {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    const at = Math.max(Date.now(), nextSlot.get(host) ?? 0);
    nextSlot.set(host, at + (GAP_MS[host] ?? 1000));
    await sleep(at - Date.now());

    let problem;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "mixitup-coverage-test/0.1", Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const body = await res.json();
        // Deezer reports errors, including rate limiting (code 4), with HTTP 200.
        if (!body?.error) return body;
        problem = `${host}: ${JSON.stringify(body.error)}`;
        if (body.error.code !== 4) throw Object.assign(new Error(problem), { final: true });
      } else {
        problem = `${host}: HTTP ${res.status}`;
        if (res.status !== 429 && res.status < 500) throw Object.assign(new Error(problem), { final: true });
      }
    } catch (e) {
      if (e.final) throw e;
      problem = `${host}: ${e.message}`;
    }
    if (attempt === 8) throw new Error(problem);
    // MusicBrainz is often "busy" and asks for a 1 s wait; back off further if it persists.
    await sleep(Math.min(1000 * 2 ** Math.floor((attempt - 1) / 3), 4000));
  }
}

const uniq = (xs) => [...new Set(xs.filter(Boolean))];
const chunk = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
function mostCommon(xs) {
  const n = new Map();
  for (const x of xs) if (x) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
function median(xs) {
  const s = xs.filter((x) => x > 0).sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
}

const deezerMatches = songs.map(async (song) => {
  const search = (q) => getJson(`https://api.deezer.com/search?limit=15&q=${encodeURIComponent(q)}`);
  // The field search misses some well-known songs, and the plain search misses others.
  const [strict, loose] = await Promise.all([
    search(`artist:"${song.artist}" track:"${song.title}"`),
    search(`${song.artist} ${song.title}`),
  ]);
  const hits = [...strict.data, ...loose.data];
  return bestMatches(song, hits.map((t) => ({ id: t.id, isrc: t.isrc, title: t.title, artist: t.artist.name })));
});

// Deezer: free, no key. `bpm` is 0 when unknown. No musical key.
async function deezer(_song, i) {
  const matches = await deezerMatches[i];
  if (!matches.length) return { found: false };
  let bpm = null;
  for (const id of uniq(matches.map((m) => m.id)).slice(0, 3)) {
    bpm = (await getJson(`https://api.deezer.com/track/${id}`)).bpm || null;
    if (bpm) break;
  }
  return { found: true, bpm, key: null };
}

// ReccoBeats: free, no key. Accepts ISRCs, up to 40 per request.
const PITCHES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const reccoFeatures = (async () => {
  const settled = await Promise.allSettled(deezerMatches);
  const isrcs = uniq(settled.flatMap((s) => (s.value ?? []).map((m) => m.isrc)));
  const byIsrc = new Map();
  for (const ids of chunk(isrcs, 20)) {
    const { content } = await getJson(`https://api.reccobeats.com/v1/audio-features?ids=${ids.join(",")}`);
    for (const f of content) byIsrc.set(f.isrc, [...(byIsrc.get(f.isrc) ?? []), f]);
  }
  return byIsrc;
})();
async function reccobeats(_song, i) {
  const matches = await deezerMatches[i];
  const byIsrc = await reccoFeatures;
  const isrc = matches.map((m) => m.isrc).find((x) => byIsrc.has(x));
  if (!isrc) return { found: false };
  const rows = byIsrc.get(isrc);
  return {
    found: true,
    bpm: median(rows.map((f) => f.tempo)),
    key: mostCommon(rows.map((f) => keyNameToCamelot(PITCHES[f.key] && PITCHES[f.key] + (f.mode === 0 ? "m" : "")))),
    energy: median(rows.map((f) => f.energy)),
  };
}

// AcousticBrainz: frozen in 2022. Needs MusicBrainz recording IDs.
async function mbSearch(group) {
  const q = group.map((s) => `(recording:"${s.title}" AND artist:"${s.artist}")`).join(" OR ");
  const mb = await getJson(`https://musicbrainz.org/ws/2/recording/?fmt=json&limit=100&query=${encodeURIComponent(q)}`);
  return mb.recordings.map((r) => ({
    id: r.id,
    title: r.disambiguation ? `${r.title} (${r.disambiguation})` : r.title,
    artist: r["artist-credit"]?.[0]?.name,
  }));
}
// Search several songs per request, since MusicBrainz is the slowest host.
const mbGroups = chunk(songs, 4).map(mbSearch);
mbGroups.forEach((p) => p.catch(() => {})); // reported per song below
async function acousticbrainz(song, i) {
  const r = await abLookup(song, await mbGroups[Math.floor(i / 4)]);
  // Recordings can be crowded out of a shared result page, so search alone before giving up.
  return r.found ? r : abLookup(song, await mbSearch([song]));
}
async function abLookup(song, hits) {
  const ids = bestMatches(song, hits).map((r) => r.id).slice(0, 25);
  if (!ids.length) return { found: false };
  const features = "rhythm.bpm;tonal.key_key;tonal.key_scale";
  const res = await getJson(`https://acousticbrainz.org/api/v1/low-level?recording_ids=${ids.join(";")}&features=${features}`);
  const rows = Object.entries(res).filter(([k]) => k !== "mbid_mapping").flatMap(([, subs]) => Object.values(subs));
  return {
    found: rows.length > 0,
    bpm: median(rows.map((r) => r.rhythm?.bpm)),
    key: mostCommon(rows.map((r) => r.tonal && keyNameToCamelot(`${r.tonal.key_key} ${r.tonal.key_scale}`))),
  };
}

// GetSongBPM: needs a free API key, and a backlink to them on your site.
async function getsongbpm(song) {
  const key = process.env.GETSONGBPM_KEY;
  const lookup = encodeURIComponent(`song:${song.title} artist:${song.artist}`);
  const { search } = await getJson(`https://api.getsong.co/search/?api_key=${key}&type=both&lookup=${lookup}`);
  // `search` is an object with an error message, not an array, when nothing matches.
  const hits = Array.isArray(search) ? search : [];
  const [hit] = bestMatches(song, hits.map((h) => ({ ...h, title: h.title ?? h.song_title, artist: h.artist?.name })));
  if (!hit) return { found: false };
  const full = hit.tempo && hit.key_of ? hit : (await getJson(`https://api.getsong.co/song/?api_key=${key}&id=${hit.id}`)).song;
  return { found: true, bpm: Number(full?.tempo) || null, key: keyNameToCamelot(full?.key_of) };
}

const sources = [
  { name: "Deezer", run: deezer },
  { name: "ReccoBeats", run: reccobeats },
  { name: "AcousticBrainz", run: acousticbrainz },
];
if (process.env.GETSONGBPM_KEY) sources.push({ name: "GetSongBPM", run: getsongbpm });
else console.log("GETSONGBPM_KEY not set, skipping GetSongBPM.\n");

const results = await Promise.all(
  sources.map(({ run }) => Promise.all(songs.map((s, i) => run(s, i).catch((e) => ({ error: e.message }))))),
);

const pct = (n) => `${n}/${songs.length} (${Math.round((n / songs.length) * 100)}%)`;
sources.forEach(({ name }, s) => {
  const count = (test) => results[s].filter(test).length;
  console.log(`${name}
  song found: ${pct(count((r) => r.found))}
  has BPM:    ${pct(count((r) => r.bpm))}
  has key:    ${pct(count((r) => r.key))}
  BPM + key:  ${pct(count((r) => r.bpm && r.key))}`);
  const failed = count((r) => r.error);
  if (failed) console.log(`  lookup failed: ${failed} (coverage may be higher)`);
  if (count((r) => r.key)) {
    const missing = songs.filter((_, i) => !(results[s][i].bpm && results[s][i].key)).map((x) => x.title);
    console.log(`  missing:    ${missing.join(", ") || "none"}`);
  }
  console.log();
});

// Coverage is not accuracy, so see how far the sources that give a key agree with each other.
const withKeys = sources.map((x, s) => ({ name: x.name, rows: results[s] })).filter((x) => x.rows.some((r) => r.key));
withKeys.forEach((a, n) => {
  for (const b of withKeys.slice(n + 1)) {
    const pairs = a.rows.map((r, i) => [r.key, b.rows[i].key]).filter(([x, y]) => x && y);
    const same = pairs.filter(([x, y]) => x === y).length;
    const near = pairs.filter(([x, y]) => x !== y && keyCompat(x, y).score >= 0.85).length;
    console.log(`Key agreement, ${a.name} vs ${b.name}: ${same}/${pairs.length} identical, ${near} more relative or adjacent\n`);
  }
});

if (details) {
  const cell = (r) => (r.error ? "failed" : `${r.bpm ? r.bpm.toFixed(0) : "-"} ${r.key ?? "-"}`).padEnd(16);
  console.log("".padEnd(36) + sources.map((s) => s.name.padEnd(16)).join(""));
  songs.forEach((x, i) => console.log(`${x.artist} - ${x.title}`.slice(0, 34).padEnd(36) + results.map((r) => cell(r[i])).join("")));
}

const errors = new Map();
for (const r of results.flat()) if (r.error) errors.set(r.error, (errors.get(r.error) ?? 0) + 1);
if (errors.size) {
  console.log("\nErrors:");
  for (const [msg, n] of errors) console.log(`  ${n}x ${msg}`);
}
