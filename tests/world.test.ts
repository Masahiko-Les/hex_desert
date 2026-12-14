import { strict as assert } from "node:assert";
import { test } from "node:test";
import { countWorld, createWorld, deliverMessage, giveThanks, plantSeed, QUESTIONS, SAMPLES } from "../src/lib/world";

const now = "2026-12-14T00:00:00.000Z";
test("100 tiles, fixed shuffled questions repeated exactly five times, prescribed geometry", () => {
  for (const demo of [true, false]) {
    const tiles = createWorld(demo);
    assert.equal(tiles.length, 100);
    assert.deepEqual(tiles, createWorld(demo));
    for (const question of QUESTIONS) assert.equal(tiles.filter(tile => tile.question === question).length, 5);
    assert.equal(tiles[10].x, 39.6);
    assert.equal(tiles[10].y, 54.8);
    assert.equal(tiles[99].id, "tile-100");
  }
});
test("all ten sample records and world statistics match the specification", () => {
  const tiles = createWorld();
  for (const [index, stage, question, answer, message, thanks] of SAMPLES) {
    const tile = tiles[index];
    assert.equal(tile.stage, stage); assert.equal(tile.question, question); assert.equal(tile.answer, answer);
    assert.equal(tile.messages[0]?.text ?? "", message); assert.equal(tile.messages[0]?.thanksText ?? "", thanks);
  }
  assert.deepEqual(countWorld(tiles), { seeds: 10, words: 6, flowers: 4 });
  assert.deepEqual(countWorld(createWorld(false)), { seeds: 0, words: 0, flowers: 0 });
});
test("seed → multiple encouragements → optional per-message thanks → permanent bloom", () => {
  let tile = plantSeed(createWorld(false)[0], "demo-a", "  私の夢です。  ");
  assert.equal(tile.stage, 1); assert.equal(tile.answer, "私の夢です。");
  assert.throws(() => plantSeed(tile, "demo-b", "上書き"));
  assert.throws(() => deliverMessage(tile, "demo-a", "自分への応援", "1", now));
  tile = deliverMessage(tile, "demo-b", "応援しています。", "1", now);
  tile = deliverMessage(tile, "demo-b", "ゆっくり進んでください。", "2", now);
  assert.equal(tile.stage, 2); assert.equal(tile.messages.length, 2);
  assert.throws(() => giveThanks(tile, "demo-b", "1", "他人からの感謝", now));
  tile = giveThanks(tile, "demo-a", "1", "ありがとう。", now);
  assert.equal(tile.stage, 3); assert.equal(tile.messages[1].thankedAt, undefined);
  assert.throws(() => giveThanks(tile, "demo-a", "1", "二重感謝", now));
  tile = deliverMessage(tile, "demo-b", "花が咲きましたね。", "3", now);
  assert.equal(tile.stage, 3); assert.equal(tile.messages.length, 3);
  assert.equal(tile.bloomedAt, now);
});
test("blank input, oversized input, and encouragement before seeding are rejected", () => {
  const desert = createWorld(false)[0];
  assert.throws(() => plantSeed(desert, "demo-a", " \n　"));
  assert.throws(() => plantSeed(desert, "demo-a", "あ".repeat(501)));
  assert.throws(() => deliverMessage(desert, "demo-b", "言葉", "1", now));
  const seed = plantSeed(desert, "demo-a", "あ".repeat(500));
  assert.throws(() => deliverMessage(seed, "demo-b", " ", "1", now));
  assert.throws(() => deliverMessage(seed, "demo-b", "あ".repeat(501), "1", now));
  const bud = deliverMessage(seed, "demo-b", "あ".repeat(500), "1", now);
  assert.throws(() => giveThanks(bud, "demo-a", "1", " ", now));
  assert.throws(() => giveThanks(bud, "demo-a", "1", "あ".repeat(301), now));
  assert.equal(giveThanks(bud, "demo-a", "1", "あ".repeat(300), now).stage, 3);
});
