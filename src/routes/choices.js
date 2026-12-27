import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import {
  parsePositiveInt,
  requireNonEmptyString,
} from "../utils/validate.js";

const router = Router();

async function ensureSameStory(fromSceneId, toSceneId) {
  const scenes = await prisma.scene.findMany({
    where: { id: { in: [fromSceneId, toSceneId] } },
    select: { id: true, storyId: true },
  });
  const fromScene = scenes.find((scene) => scene.id === fromSceneId);
  const toScene = scenes.find((scene) => scene.id === toSceneId);
  if (!fromScene || !toScene) throw new HttpError(404, "Source or destination scene not found");
  if (fromScene.storyId !== toScene.storyId) {
    throw new HttpError(400, "A choice destination must belong to the same story as its source");
  }
}

router.get("/scenes/:sceneId/choices", async (req, res, next) => {
  try {
    const fromSceneId = parsePositiveInt(req.params.sceneId, "scene id");
    const scene = await prisma.scene.findUnique({
      where: { id: fromSceneId },
      select: { id: true },
    });
    if (!scene) throw new HttpError(404, "Scene not found");
    const choices = await prisma.choice.findMany({
      where: { fromSceneId },
      orderBy: { id: "asc" },
      include: { toScene: { select: { id: true, title: true } } },
    });
    res.json({ choices });
  } catch (err) {
    next(err);
  }
});

router.post("/scenes/:sceneId/choices", async (req, res, next) => {
  try {
    const fromSceneId = parsePositiveInt(req.params.sceneId, "scene id");
    const label = requireNonEmptyString(req.body?.label, "label", 200);
    const toSceneId = parsePositiveInt(req.body?.toSceneId, "toSceneId");
    await ensureSameStory(fromSceneId, toSceneId);
    const choice = await prisma.choice.create({
      data: { fromSceneId, toSceneId, label },
      include: { toScene: { select: { id: true, title: true } } },
    });
    res.status(201).json(choice);
  } catch (err) {
    next(err);
  }
});

async function updateChoice(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, "choice id");
    const existing = await prisma.choice.findUnique({
      where: { id },
      select: { id: true, fromSceneId: true, toSceneId: true },
    });
    if (!existing) throw new HttpError(404, "Choice not found");
    const data = {};
    if (req.body?.label !== undefined) {
      data.label = requireNonEmptyString(req.body.label, "label", 200);
    }
    if (req.body?.toSceneId !== undefined) {
      data.toSceneId = parsePositiveInt(req.body.toSceneId, "toSceneId");
    }
    if (Object.keys(data).length === 0) {
      throw new HttpError(400, "Provide a label or destination to update");
    }
    await ensureSameStory(existing.fromSceneId, data.toSceneId ?? existing.toSceneId);
    const choice = await prisma.choice.update({
      where: { id },
      data,
      include: { toScene: { select: { id: true, title: true } } },
    });
    res.json(choice);
  } catch (err) {
    next(err);
  }
}

router.patch("/choices/:id", updateChoice);
router.put("/choices/:id", updateChoice);

router.delete("/choices/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "choice id");
    await prisma.choice.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
