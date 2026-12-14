import { strict as assert } from "node:assert";
import { test } from "node:test";
import { deleteMessage, deleteSeed, deleteThanks, moderateTile, publicTile, validatePost, visibleCounts } from "../src/lib/moderation";
import { createWorld, giveThanks } from "../src/lib/world";

test("public projection contains no owner IDs, hidden text or hidden message text", () => {
  const tile = createWorld()[45];
  const projected = publicTile(tile);
  assert.equal("authorUid" in projected, false);
  assert.equal("authorUid" in projected.messages[0], false);
  const hidden = publicTile(moderateTile(tile, "seed", undefined, true));
  assert.equal(hidden.answer, ""); assert.equal(hidden.messages.length, 0); assert.equal(hidden.stage, 0);
  assert.deepEqual(visibleCounts([moderateTile(tile, "seed", undefined, true)]), { seeds: 0, words: 0, flowers: 0 });
  assert.equal(publicTile(moderateTile(tile, "message", tile.messages[0].id, true)).messages.length, 0);
  const hiddenThanks = moderateTile(tile, "thanks", tile.messages[0].id, true);
  assert.equal(publicTile(hiddenThanks).messages[0].thanksText, undefined);
  assert.equal(publicTile(moderateTile(hiddenThanks, "thanks", tile.messages[0].id, false)).messages[0].thanksText, tile.messages[0].thanksText);
});
test("deletion requires ownership; blooming history survives message and thanks deletion", () => {
  const tile = createWorld()[45];
  assert.throws(() => deleteSeed(tile, "demo-a"));
  assert.throws(() => deleteMessage(tile, "demo-b", tile.messages[0].id));
  assert.throws(() => deleteThanks(tile, "demo-a", tile.messages[0].id));
  assert.equal(deleteMessage(tile, "demo-a", tile.messages[0].id).stage, 3);
  assert.equal(deleteThanks(tile, "demo-b", tile.messages[0].id).stage, 3);
  assert.equal(deleteThanks(tile, "demo-b", tile.messages[0].id).messages[0].thanksText, undefined);
  const hiddenThanks = moderateTile(tile, "thanks", tile.messages[0].id, true);
  const removed = deleteThanks(hiddenThanks, "demo-b", tile.messages[0].id);
  const renewed = giveThanks(removed, "demo-b", tile.messages[0].id, "改めて、ありがとう。", "2026-12-14T00:00:00.000Z");
  assert.equal(publicTile(renewed).messages[0].thanksText, "改めて、ありがとう。");
  const desert = deleteSeed(tile, "demo-b");
  assert.equal(desert.stage, 0); assert.equal(desert.answer, ""); assert.equal(desert.messages.length, 0); assert.equal(desert.authorUid, undefined);
});
test("basic post checks reject obvious personal details and dangerous encouragement without blocking distress", () => {
  assert.throws(() => validatePost("連絡先はhello@example.comです", 500));
  assert.throws(() => validatePost("090-1234-5678", 500));
  assert.throws(() => validatePost("自殺しろ", 500));
  assert.equal(validatePost("つらくて、誰かに話を聞いてほしいです。", 500), "つらくて、誰かに話を聞いてほしいです。");
});
