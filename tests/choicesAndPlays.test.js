import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createTestContext, jsonRequest } from "./helpers.js";

let context;

before(async () => {
  context = await createTestContext();
});

after(async () => {
  await context?.close();
});

test("choices reject cross-story destinations and playthroughs only accept legal moves", async () => {
  const createStory = async (title) => {
    const result = await jsonRequest(context, "/api/stories", {
      method: "POST",
      body: { title },
    });
    return result.data;
  };
  const firstStory = await createStory("Choice Rules");
  const otherStory = await createStory("Separate Story");
  const createScene = async (storyId, title, isEnding = false) => {
    const result = await jsonRequest(context, "/api/scenes", {
      method: "POST",
      body: { storyId, title, body: `${title} text`, isEnding },
    });
    return result.data;
  };
  const start = await createScene(firstStory.id, "Start");
  const middle = await createScene(firstStory.id, "Middle");
  const ending = await createScene(firstStory.id, "Finish", true);
  const outside = await createScene(otherStory.id, "Outside", true);

  const crossStory = await jsonRequest(context, `/api/scenes/${start.id}/choices`, {
    method: "POST",
    body: { label: "Escape", toSceneId: outside.id },
  });
  assert.equal(crossStory.response.status, 400);

  const firstChoice = await jsonRequest(context, `/api/scenes/${start.id}/choices`, {
    method: "POST",
    body: { label: "Continue", toSceneId: middle.id },
  });
  const secondChoice = await jsonRequest(context, `/api/scenes/${middle.id}/choices`, {
    method: "POST",
    body: { label: "Finish", toSceneId: ending.id },
  });
  const foreignChoice = await jsonRequest(context, `/api/scenes/${outside.id}/choices`, {
    method: "POST",
    body: { label: "Stay outside", toSceneId: outside.id },
  });
  const crossStoryUpdate = await jsonRequest(context, `/api/choices/${firstChoice.data.id}`, {
    method: "PATCH",
    body: { toSceneId: outside.id },
  });
  assert.equal(crossStoryUpdate.response.status, 400);
  await jsonRequest(context, `/api/stories/${firstStory.id}`, {
    method: "PUT",
    body: { startSceneId: start.id },
  });
  const begun = await jsonRequest(context, "/api/plays", {
    method: "POST",
    body: { storyId: firstStory.id },
  });
  assert.equal(begun.response.status, 201);
  assert.equal(begun.data.currentScene.id, start.id);
  assert.equal(begun.data.currentSceneId, start.id);

  await jsonRequest(context, `/api/stories/${firstStory.id}/publish`, { method: "POST" });

  const illegal = await jsonRequest(context, `/api/plays/${begun.data.id}/choices`, {
    method: "POST",
    body: { choiceId: secondChoice.data.id },
  });
  assert.equal(illegal.response.status, 409);
  const foreignMove = await jsonRequest(context, `/api/plays/${begun.data.id}/choices`, {
    method: "POST",
    body: { choiceId: foreignChoice.data.id },
  });
  assert.equal(foreignMove.response.status, 409);
  const unchanged = await jsonRequest(context, `/api/plays/${begun.data.id}`);
  assert.equal(unchanged.data.currentScene.id, start.id);

  const moved = await jsonRequest(context, `/api/plays/${begun.data.id}/choices`, {
    method: "POST",
    body: { choiceId: firstChoice.data.id },
  });
  assert.equal(moved.data.currentScene.id, middle.id);
  const finished = await jsonRequest(context, `/api/plays/${begun.data.id}/choices`, {
    method: "POST",
    body: { choiceId: secondChoice.data.id },
  });
  assert.equal(finished.data.currentScene.id, ending.id);
  assert.equal(finished.data.finished, true);

  const changedChoice = await jsonRequest(context, `/api/choices/${firstChoice.data.id}`, {
    method: "PATCH",
    body: { label: "Go onward" },
  });
  assert.equal(changedChoice.data.label, "Go onward");
  const deletedChoice = await jsonRequest(context, `/api/choices/${firstChoice.data.id}`, {
    method: "DELETE",
  });
  assert.equal(deletedChoice.response.status, 204);
});
