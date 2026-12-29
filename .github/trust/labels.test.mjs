import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { changes } from "./labels.mjs";

const item = (id, ...labels) => ({
  user: { id, login: "v2nt" }, author_association: "OWNER",
  labels: labels.map(name => ({ name })),
});

test("owner and vouches use IDs even when logins or associations disagree", () => {
  assert.deepEqual(changes(item(1), 1, []).add, ["role:owner", "vouch:trusted"]);
  assert.deepEqual(changes(item(2), 1, [2]).add, ["role:contributor", "vouch:trusted"]);
  assert.deepEqual(changes(item(3), 1, [2]).add, ["role:contributor", "vouch:unvouched"]);
  assert.deepEqual(changes(item(undefined), 1, []).add, ["role:contributor", "vouch:unvouched"]);
});

test("revocation and manual relabeling preserve unrelated labels", () => {
  assert.deepEqual(changes(item(2, "bug", "role:owner", "vouch:trusted"), 1, []), {
    remove: ["role:owner", "vouch:trusted"], add: ["role:contributor", "vouch:unvouched"],
  });
  assert.deepEqual(changes(item(2, "role:contributor", "vouch:unvouched"), 1, [2]),
    { remove: ["vouch:unvouched"], add: ["vouch:trusted"] });
  assert.deepEqual(changes(item(1, "role:owner", "vouch:trusted"), 1, []), { remove: [], add: [] });
});

test("invalid IDs fail closed and the checked-in list is valid", () => {
  for (const invalid of [null, 0, -1, "v2nt", 1.2]) {
    assert.throws(() => changes(item(1), invalid, []));
    assert.throws(() => changes(item(1), 1, [invalid]));
  }
  const list = JSON.parse(readFileSync(new URL("./vouched.json", import.meta.url)));
  changes(item(1), 1, list);
  assert.equal(new Set(list).size, list.length);
});
