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

test("story CRUD, filtering, pagination, and publication validation", async () => {
  const created = await jsonRequest(context, "/api/stories", {
    method: "POST",
    body: { title: "A Test Adventure", summary: "A quiet mystery" },
  });
  assert.equal(created.response.status, 201);
  const storyId = created.data.id;

  const filtered = await jsonRequest(context, "/api/stories?search=quiet&perPage=500");
  assert.equal(filtered.data.total, 1);
  assert.equal(filtered.data.perPage, 50);
  assert.equal(filtered.data.stories[0].id, storyId);

  const firstScene = await jsonRequest(context, `/api/stories/${storyId}/scenes`, {
    method: "POST",
    body: { title: "Arrival", body: "A door stands open." },
  });
  const ending = await jsonRequest(context, `/api/stories/${storyId}/scenes`, {
    method: "POST",
    body: { title: "The End", body: "The mystery is solved.", isEnding: true },
  });
  const nestedScenes = await jsonRequest(context, `/api/stories/${storyId}/scenes`);
  assert.equal(nestedScenes.response.status, 200);
  assert.equal(nestedScenes.data.length, 2);
  await jsonRequest(context, `/api/stories/${storyId}`, {
    method: "PATCH",
    body: { startSceneId: firstScene.data.id },
  });

  const invalidPublish = await jsonRequest(context, `/api/stories/${storyId}/publish`, {
    method: "POST",
  });
  assert.equal(invalidPublish.response.status, 409);
  assert.deepEqual(invalidPublish.data.details.deadEnds, [
    { id: firstScene.data.id, title: "Arrival" },
  ]);
  assert.deepEqual(invalidPublish.data.details.unreachable, [
    { id: ending.data.id, title: "The End" },
  ]);

  await jsonRequest(context, `/api/scenes/${firstScene.data.id}/choices`, {
    method: "POST",
    body: { label: "Step inside", toSceneId: ending.data.id },
  });
  const publish = await jsonRequest(context, `/api/stories/${storyId}/publish`, {
    method: "POST",
  });
  assert.equal(publish.response.status, 200);
  assert.equal(publish.data.published, true);

  const blockedDelete = await jsonRequest(context, `/api/scenes/${ending.data.id}`, {
    method: "DELETE",
  });
  assert.equal(blockedDelete.response.status, 409);
  assert.equal(blockedDelete.data.details.incomingChoices.length, 1);
  const update = await jsonRequest(context, `/api/stories/${storyId}`, {
    method: "PATCH",
    body: { title: "The Test Adventure" },
  });
  assert.equal(update.data.title, "The Test Adventure");
  const unpublish = await jsonRequest(context, `/api/stories/${storyId}`, {
    method: "PATCH",
    body: { published: false },
  });
  assert.equal(unpublish.data.published, false);
});

test("story input is validated and missing records return 404", async () => {
  const invalid = await jsonRequest(context, "/api/stories", {
    method: "POST",
    body: { title: "  " },
  });
  assert.equal(invalid.response.status, 400);
  const missing = await jsonRequest(context, "/api/stories/99999");
  assert.equal(missing.response.status, 404);
});

test("deleting a story cascades through scenes and their choices", async () => {
  const story = (await jsonRequest(context, "/api/stories", {
    method: "POST",
    body: { title: "Delete Cascade Test" },
  })).data;
  const first = (await jsonRequest(context, `/api/stories/${story.id}/scenes`, {
    method: "POST",
    body: { title: "First", body: "First scene" },
  })).data;
  const second = (await jsonRequest(context, "/api/scenes", {
    method: "POST",
    body: { storyId: story.id, title: "Second", body: "Second scene", isEnding: true },
  })).data;
  await jsonRequest(context, `/api/scenes/${first.id}/choices`, {
    method: "POST",
    body: { label: "Continue", toSceneId: second.id },
  });

  const removed = await jsonRequest(context, `/api/stories/${story.id}`, { method: "DELETE" });
  assert.equal(removed.response.status, 204);
  const remaining = await context.prisma.scene.count({ where: { storyId: story.id } });
  assert.equal(remaining, 0);
});
