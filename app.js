import { rank } from "./src/matcher.js";

const $ = (id) => document.getElementById(id);
const el = {
  search: $("search"), results: $("search-results"), random: $("random"),
  arc: $("arc"), length: $("length"),
  chainSection: $("chain-section"), chain: $("chain"), progress: $("progress"),
  optionsSection: $("options-section"), options: $("options"),
  undo: $("undo"), restart: $("restart"), copyLink: $("copy-link"),
  copyText: $("copy-text"), csv: $("download-csv"), status: $("status"),
  setup: $("setup"),
};

let tracks = [];
let byId = new Map();
let chain = []; // array of track ids

const maxLen = () => Math.min(30, Math.max(3, Number(el.length.value) || 8));

function say(msg) { el.status.textContent = msg; }

function text(parent, tag, cls, value) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = value;
  parent.appendChild(n);
  return n;
}

function trackButton(t, onClick, extra) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "item";
  if (extra?.badge) text(b, "span", "badge", extra.badge);
  text(b, "div", "title", t.title);
  text(b, "div", "meta", `${t.artist} · ${t.genre} · ${t.bpm} BPM · ${t.key} · energy ${t.energy}`);
  if (extra?.why) text(b, "div", "why", extra.why);
  b.addEventListener("click", onClick);
  return b;
}

function renderSearch() {
  const q = el.search.value.trim().toLowerCase();
  el.results.replaceChildren();
  if (!q) return;
  const hits = tracks
    .filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(q))
    .slice(0, 6);
  if (!hits.length) { text(el.results, "p", "", "No matches."); return; }
  for (const t of hits) el.results.appendChild(trackButton(t, () => start(t.id)));
}

function start(id) {
  chain = [id];
  el.search.value = "";
  el.results.replaceChildren();
  render();
}

function pick(id) {
  if (chain.length < maxLen()) chain.push(id);
  render();
}

function render() {
  const started = chain.length > 0;
  el.chainSection.hidden = !started;
  el.optionsSection.hidden = !started;
  if (!started) return;

  el.chain.replaceChildren();
  chain.forEach((id) => {
    const t = byId.get(id);
    const li = document.createElement("li");
    li.append(`${t.title} `);
    text(li, "small", "", `${t.artist} · ${t.bpm} BPM · ${t.key}`);
    el.chain.appendChild(li);
  });
  el.progress.textContent = `(${chain.length}/${maxLen()})`;

  el.options.replaceChildren();
  if (chain.length >= maxLen()) {
    text(el.options, "p", "", "Your set is complete. Copy or download it above.");
    return;
  }
  const current = byId.get(chain[chain.length - 1]);
  const options = rank(current, tracks, { arc: el.arc.value, exclude: new Set(chain), limit: 8 });
  if (!options.length) {
    text(el.options, "p", "", "No good blends left from here. Try undoing a step.");
    return;
  }
  for (const o of options) {
    el.options.appendChild(
      trackButton(o.track, () => pick(o.track.id), {
        badge: `${Math.round(o.score * 100)}% match`,
        why: o.reasons.join(" · "),
      })
    );
  }
}

function tracklistText() {
  return chain.map((id, i) => {
    const t = byId.get(id);
    return `${i + 1}. ${t.artist} - ${t.title} (${t.bpm} BPM, ${t.key})`;
  }).join("\n");
}

function csvEscape(v) { return `"${String(v).replaceAll('"', '""')}"`; }

async function copy(value, okMsg) {
  try {
    await navigator.clipboard.writeText(value);
    say(okMsg);
  } catch {
    say("Couldn't copy automatically. Select and copy manually.");
  }
}

function shareUrl() {
  const u = new URL(location.href);
  u.hash = `set=${chain.join(",")}&arc=${el.arc.value}`;
  return u.toString();
}

function loadFromHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const ids = (params.get("set") || "").split(",").map(Number).filter((n) => byId.has(n));
  if (params.get("arc") && ["steady", "build", "cool"].includes(params.get("arc"))) {
    el.arc.value = params.get("arc");
  }
  if (ids.length) { chain = ids; el.length.value = Math.max(ids.length, Number(el.length.value) || 8); }
}

async function init() {
  try {
    const res = await fetch("data/tracks.json");
    if (!res.ok) throw new Error(String(res.status));
    tracks = await res.json();
  } catch {
    say("Couldn't load data/tracks.json. Run `npm run data` and serve with `npm start`.");
    el.chainSection.hidden = false;
    return;
  }
  byId = new Map(tracks.map((t) => [t.id, t]));

  el.search.addEventListener("input", renderSearch);
  el.random.addEventListener("click", () => start(tracks[Math.floor(Math.random() * tracks.length)].id));
  el.arc.addEventListener("change", render);
  el.length.addEventListener("change", render);
  el.undo.addEventListener("click", () => { if (chain.length > 1) chain.pop(); render(); });
  el.restart.addEventListener("click", () => { chain = []; say(""); render(); });
  el.copyLink.addEventListener("click", () => copy(shareUrl(), "Share link copied."));
  el.copyText.addEventListener("click", () => copy(tracklistText(), "Tracklist copied."));
  el.csv.addEventListener("click", () => {
    const rows = ["position,title,artist,bpm,key,energy"].concat(
      chain.map((id, i) => {
        const t = byId.get(id);
        return [i + 1, t.title, t.artist, t.bpm, t.key, t.energy].map(csvEscape).join(",");
      })
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    a.download = "mixitup-set.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  loadFromHash();
  render();
}

init();
