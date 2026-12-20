import { keyCompat } from "./camelot.js";

// Energy arcs: the energy change we want from one track to the next (1-10 scale).
export const ARCS = {
  build: 1,
  steady: 0,
  cool: -1,
};

const MAX_BPM_DIFF = 0.08; // 8% tempo stretch is the most we will suggest

/**
 * Tempo fit between two tracks. Also considers half-time / double-time.
 * Returns { score: 0..1, label }.
 */
export function bpmFit(from, to) {
  const options = [
    { bpm: to, tag: "" },
    { bpm: to * 2, tag: " (double-time)" },
    { bpm: to / 2, tag: " (half-time)" },
  ];
  let best = null;
  for (const o of options) {
    const pct = Math.abs(o.bpm - from) / from;
    if (!best || pct < best.pct) best = { ...o, pct };
  }
  const score = Math.max(0, 1 - best.pct / MAX_BPM_DIFF);
  const delta = Math.round(Math.abs(best.bpm - from) * 10) / 10;
  const label = delta === 0 ? `same tempo${best.tag}` : `${delta} BPM apart${best.tag}`;
  return { score, label };
}

/** How well does the energy change match the arc we want? */
export function energyFit(from, to, arc = "steady") {
  const target = ARCS[arc] ?? 0;
  const delta = to.energy - from.energy;
  const score = Math.max(0, 1 - Math.abs(delta - target) / 3);
  const dir = delta > 0 ? "energy up" : delta < 0 ? "energy down" : "same energy";
  return { score, label: dir };
}

/**
 * Score one candidate as the next track after `from`.
 * Returns null if it should not be suggested at all.
 */
export function scoreTransition(from, to, arc = "steady") {
  const key = keyCompat(from.key, to.key);
  const bpm = bpmFit(from.bpm, to.bpm);
  if (key.score === 0 || bpm.score === 0) return null; // hard filters

  const energy = energyFit(from, to, arc);
  const score = 0.45 * key.score + 0.35 * bpm.score + 0.2 * energy.score;
  return {
    track: to,
    score,
    reasons: [key.label, bpm.label, energy.label],
  };
}

/**
 * Rank the best next tracks.
 * opts: { arc, exclude: Set of ids already used, limit }
 */
export function rank(from, tracks, opts = {}) {
  const { arc = "steady", exclude = new Set(), limit = 8 } = opts;
  return tracks
    .filter((t) => t.id !== from.id && !exclude.has(t.id))
    .map((t) => scoreTransition(from, t, arc))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
