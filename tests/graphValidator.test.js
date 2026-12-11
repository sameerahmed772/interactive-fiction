import test from "node:test";
import assert from "node:assert/strict";
import { validateStoryGraph } from "../src/services/graphValidator.js";

test("graph validator accepts a reachable graph with an ending", () => {
  const result = validateStoryGraph(
    { startSceneId: 1 },
    [
      { id: 1, title: "Start", isEnding: false },
      { id: 2, title: "Finish", isEnding: true },
    ],
    [{ fromSceneId: 1, toSceneId: 2 }],
  );
  assert.deepEqual(result, {
    valid: true,
    missingStartScene: false,
    unreachable: [],
    deadEnds: [],
  });
});

test("graph validator reports unreachable and choice-less non-ending scenes", () => {
  const result = validateStoryGraph(
    { startSceneId: 1 },
    [
      { id: 1, title: "Start", isEnding: false },
      { id: 2, title: "Ending", isEnding: true },
      { id: 3, title: "Lost", isEnding: false },
    ],
    [{ fromSceneId: 1, toSceneId: 2 }],
  );
  assert.equal(result.valid, false);
  assert.deepEqual(result.unreachable, [{ id: 3, title: "Lost" }]);
  assert.deepEqual(result.deadEnds, [{ id: 3, title: "Lost" }]);
});

test("graph validator reports every scene as unreachable when the start is missing", () => {
  const result = validateStoryGraph(
    { startSceneId: null },
    [{ id: 4, title: "Only scene", isEnding: true }],
    [],
  );
  assert.equal(result.valid, false);
  assert.equal(result.missingStartScene, true);
  assert.deepEqual(result.unreachable, []);
});
