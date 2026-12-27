import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import { parsePositiveInt } from "../utils/validate.js";

const router = Router();

async function getPlayState(playId) {
  const play = await prisma.playthrough.findUnique({
    where: { id: playId },
    include: {
      story: { select: { id: true, title: true, published: true } },
      currentScene: {
        select: {
          id: true,
          title: true,
          body: true,
          isEnding: true,
          outgoingChoices: {
            orderBy: { id: "asc" },
            select: { id: true, label: true },
          },
        },
      },
    },
  });
  if (!play) throw new HttpError(404, "Playthrough not found");
  return {
    id: play.id,
    storyId: play.storyId,
    story: play.story,
    currentSceneId: play.currentSceneId,
    currentScene: {
      id: play.currentScene.id,
      title: play.currentScene.title,
      body: play.currentScene.body,
      isEnding: play.currentScene.isEnding,
    },
    choices: play.currentScene.outgoingChoices,
    finished: play.currentScene.isEnding,
    createdAt: play.createdAt,
    updatedAt: play.updatedAt,
  };
}

router.post("/", async (req, res, next) => {
  try {
    const storyId = parsePositiveInt(req.body?.storyId, "storyId");
    const story = await prisma.story.findUnique({
      where: { id: storyId },
      select: { id: true, published: true, startSceneId: true },
    });
    if (!story) throw new HttpError(404, "Story not found");
    if (story.startSceneId === null) {
      throw new HttpError(409, "Cannot play this story because no start scene is set");
    }
    const startScene = await prisma.scene.findFirst({
      where: { id: story.startSceneId, storyId },
      select: { id: true },
    });
    if (!startScene) throw new HttpError(409, "This story has an invalid start scene");

    const play = await prisma.playthrough.create({
      data: { storyId, currentSceneId: startScene.id },
    });
    res.status(201).json(await getPlayState(play.id));
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "play id");
    res.json(await getPlayState(id));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/choices", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "play id");
    const choiceId = parsePositiveInt(req.body?.choiceId, "choiceId");
    const [play, choice] = await Promise.all([
      prisma.playthrough.findUnique({
        where: { id },
        select: { id: true, storyId: true, currentSceneId: true },
      }),
      prisma.choice.findUnique({
        where: { id: choiceId },
        include: {
          fromScene: { select: { storyId: true } },
          toScene: { select: { storyId: true } },
        },
      }),
    ]);
    if (!play) throw new HttpError(404, "Playthrough not found");
    if (!choice) throw new HttpError(404, "Choice not found");
    if (choice.fromScene.storyId !== play.storyId
      || choice.toScene.storyId !== play.storyId
      || choice.fromSceneId !== play.currentSceneId) {
      throw new HttpError(409, "Illegal move: this choice does not leave your current scene");
    }

    const result = await prisma.playthrough.updateMany({
      where: { id, currentSceneId: play.currentSceneId },
      data: { currentSceneId: choice.toSceneId },
    });
    if (result.count !== 1) {
      throw new HttpError(409, "Your playthrough changed; reload the current scene");
    }
    res.json(await getPlayState(id));
  } catch (err) {
    next(err);
  }
});

export default router;
