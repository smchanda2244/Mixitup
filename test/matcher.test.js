import { test } from "node:test";
import assert from "node:assert/strict";
import { keyCompat, parseCamelot } from "../src/camelot.js";
import { bpmFit, scoreTransition, rank } from "../src/matcher.js";

test("parseCamelot accepts valid codes and rejects bad ones", () => {
  assert.deepEqual(parseCamelot("8A"), { n: 8, letter: "A" });
  assert.equal(parseCamelot("13A"), null);
  assert.equal(parseCamelot("8C"), null);
});

test("key compatibility follows the Camelot wheel", () => {
  assert.equal(keyCompat("8A", "8A").score, 1);
  assert.equal(keyCompat("8A", "8B").label, "relative major/minor");
  assert.equal(keyCompat("8A", "9A").label, "one step up the wheel");
  assert.equal(keyCompat("1A", "12A").label, "one step down the wheel"); // wraps around
  assert.equal(keyCompat("8A", "3B").score, 0);
});

test("bpmFit handles close, far, and half/double-time tempos", () => {
  assert.ok(bpmFit(124, 126).score > 0.7);
  assert.equal(bpmFit(124, 150).score, 0);
  assert.match(bpmFit(87, 174).label, /half-time/); // 174 played at half speed = 87
  assert.match(bpmFit(174, 87).label, /double-time/); // 87 played at double speed = 174
  assert.ok(bpmFit(87, 174).score > 0.9);
});

test("clashing keys are filtered out", () => {
  const a = { id: 1, key: "8A", bpm: 124, energy: 6 };
  const b = { id: 2, key: "3B", bpm: 124, energy: 6 };
  assert.equal(scoreTransition(a, b), null);
});

test("build arc prefers rising energy", () => {
  const from = { id: 1, key: "8A", bpm: 124, energy: 5 };
  const up = { id: 2, key: "8A", bpm: 124, energy: 6 };
  const down = { id: 3, key: "8A", bpm: 124, energy: 4 };
  const r = rank(from, [up, down], { arc: "build" });
  assert.equal(r[0].track.id, 2);
});

test("rank excludes the current track and already-used ones", () => {
  const from = { id: 1, key: "8A", bpm: 124, energy: 5 };
  const t2 = { id: 2, key: "8A", bpm: 124, energy: 5 };
  const t3 = { id: 3, key: "9A", bpm: 125, energy: 5 };
  const r = rank(from, [from, t2, t3], { exclude: new Set([2]) });
  assert.deepEqual(r.map((x) => x.track.id), [3]);
});

import { keyNameToCamelot } from "../src/camelot.js";

test("keyNameToCamelot converts common key names", () => {
  assert.equal(keyNameToCamelot("Am"), "8A");
  assert.equal(keyNameToCamelot("C"), "8B");
  assert.equal(keyNameToCamelot("F#m"), "11A");
  assert.equal(keyNameToCamelot("Bb"), "6B");
  assert.equal(keyNameToCamelot("E♭ minor"), "2A");
  assert.equal(keyNameToCamelot("D major"), "10B");
  assert.equal(keyNameToCamelot("H"), null);
  assert.equal(keyNameToCamelot(""), null);
});
