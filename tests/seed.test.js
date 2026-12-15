import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createTestContext } from "./helpers.js";

let context;

before(async () => {
  context = await createTestContext();
});

after(async () => {
  await context?.close();
});

test("seed creates one valid eight-scene branching story and is idempotent", async () => {
  const runSeed = () => execFileSync(process.execPath, ["prisma/seed.js"], {
    cwd: process.cwd(),
    env: process.env,
    encoding: "utf8",
  });

  const firstOutput = runSeed();
  assert.match(firstOutput, /8 scenes and 12 choices/);
  const story = await context.prisma.story.findFirst({
    where: { title: "The Lantern of Blackrock" },
    include: {
      scenes: {
        include: { outgoingChoices: { select: { toSceneId: true } } },
      },
    },
  });
  assert.ok(story);
  assert.equal(story.published, true);
  assert.equal(story.scenes.length, 8);
  assert.equal(story.scenes.reduce((count, scene) => count + scene.outgoingChoices.length, 0), 12);
  assert.equal(story.scenes.filter((scene) => scene.isEnding).length, 2);

  const secondOutput = runSeed();
  assert.match(secondOutput, /already exists.*skipping seed/);
  assert.equal(await context.prisma.story.count({ where: { title: story.title } }), 1);
});
