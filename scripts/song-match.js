// Decide whether a search hit is the song we asked for, not a remix, cover or live take.

const plain = (s) =>
  String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ");
const squash = (s) => plain(s).replace(/[^\p{L}\p{N}]+/gu, "");

export const normArtist = (s) => squash(plain(s).trim().replace(/^the\s+/, ""));

const QUALIFIER = /\(([^)]*)\)|\[([^\]]*)\]|\s-\s(.*)$/g;
export const normTitle = (s) => squash(plain(s).replace(QUALIFIER, " "));

const OTHER_RECORDING =
  /\b(remix|rmx|rework|live|unplugged|acoustic|karaoke|tribute|instrumental|cover|slowed|sped|stripped|lullaby|piano|mashup|medley|demo|a cappella|acapella|in the style of)\b/;
const SAME_RECORDING =
  /^(feat|ft|featuring|with|album version|single version|original|radio edit|radio mix|extended|club mix|edit|explicit|clean|remaster|\d{4} remaster|mono|stereo)\b/;

/**
 * 0 = the song itself, 1 = probably (unrecognised subtitle, e.g. "(A Man After Midnight)"),
 * null = a different song, artist or recording.
 */
export function matchRank(want, hit) {
  if (normArtist(want.artist) !== normArtist(hit.artist)) return null;
  if (normTitle(want.title) !== normTitle(hit.title)) return null;
  const quals = [...plain(hit.title).matchAll(QUALIFIER)].map((m) => (m[1] ?? m[2] ?? m[3]).trim());
  if (quals.some((q) => OTHER_RECORDING.test(q))) return null;
  return quals.every((q) => SAME_RECORDING.test(q)) ? 0 : 1;
}

/** Hits that match, best rank only, in their original (relevance) order. */
export function bestMatches(want, hits) {
  const ranked = hits.map((hit) => ({ hit, rank: matchRank(want, hit) })).filter((r) => r.rank !== null);
  const best = Math.min(...ranked.map((r) => r.rank));
  return ranked.filter((r) => r.rank === best).map((r) => r.hit);
}
