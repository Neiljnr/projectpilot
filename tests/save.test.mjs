import test from "node:test";
import assert from "node:assert/strict";
import { createProjectWriter, clearMatchingDraft, recoveryKey } from "../src/lib/project-save.mjs";

test("saves wait for the prior revision and isolate project IDs", async () => {
  const calls = [];
  const writer = createProjectWriter("student", async (_, options) => {
    calls.push(JSON.parse(options.body));
    await new Promise(resolve => setTimeout(resolve, 5));
    return Response.json({ revision: String(calls.length) });
  });
  writer.remember("a", "initial");
  await Promise.all(["a", "a", "b"].map(id => writer.save({ id })));
  assert.deepEqual(calls.map(c => c.revision), ["initial", "1", null]);
  assert.ok(calls.every(c => c.owner === "student"));
});

test("a rejected write never advances the revision or blocks the queue", async () => {
  let count = 0;
  const writer = createProjectWriter("student", async (_, options) => {
    assert.equal(JSON.parse(options.body).revision, "old");
    if (++count === 1) return Response.json({error: "conflict"}, {status: 409});
    return Response.json({revision: "new"});
  });
  writer.remember("a", "old");
  await assert.rejects(writer.save({id: "a"}), /conflict/);
  assert.equal((await writer.save({id: "a"})).revision, "new");
});

test("confirming an older save preserves a newer recovery draft", () => {
  const key = recoveryKey("a");
  assert.notEqual(key, recoveryKey("b"));
  let value = "latest";
  const storage = { getItem: () => value, removeItem: () => { value = null; } };
  clearMatchingDraft(storage, key, "older");
  assert.equal(value, "latest");
  clearMatchingDraft(storage, key, "latest");
  assert.equal(value, null);
});
