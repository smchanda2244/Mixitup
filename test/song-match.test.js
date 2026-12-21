import test from "node:test";
import assert from "node:assert/strict";
import { bestMatches, matchRank } from "../scripts/song-match.js";

const hit = (artist, title) => ({ artist, title });

test("accepts the song despite case, punctuation and credits", () => {
  assert.equal(matchRank(hit("Usher", "Yeah!"), hit("USHER", "Yeah! (feat. Lil Jon & Ludacris)")), 0);
  assert.equal(matchRank(hit("The Black Eyed Peas", "Pump It"), hit("Black Eyed Peas", "Pump It")), 0);
  assert.equal(matchRank(hit("Kings of Tomorrow", "Finally"), hit("Kings Of Tomorrow", "Finally (Extended Mix)")), 0);
});

test("rejects other artists, songs and recordings", () => {
  assert.equal(matchRank(hit("ABBA", "Gimme! Gimme! Gimme!"), hit("Madonna", "Hung Up")), null);
  assert.equal(matchRank(hit("deadmau5", "Strobe"), hit("deadmau5", "I Remember (Strobelight Edit)")), null);
  assert.equal(matchRank(hit("The Weeknd", "Starboy"), hit("The Weeknd", "Starboy (Kygo Remix)")), null);
  assert.equal(matchRank(hit("a-ha", "Take On Me"), hit("a-ha", "Take On Me (MTV Unplugged)")), null);
});

test("prefers the plain title over unrecognised subtitles", () => {
  const hits = [hit("Faithless", "Insomnia (Monster Mix)"), hit("Faithless", "Insomnia")];
  assert.deepEqual(bestMatches(hit("Faithless", "Insomnia"), hits), [hits[1]]);
  assert.equal(bestMatches(hit("Faithless", "Insomnia"), hits.slice(0, 1)).length, 1);
  assert.deepEqual(bestMatches(hit("Faithless", "Insomnia"), []), []);
});
