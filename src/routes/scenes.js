import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import {
  parsePositiveInt,
  requireNonEmptyString,
} from "../utils/validate.js";

const router = Router();

function parseBoolean(value, fieldName) {
  if (typeof value !== "boolean") {
    throw new HttpError(400, `${fieldName} must be a boolean`);
  }
  return value;
}

function parseSceneInput(body, includeStoryId = false) {
  const data = {
    title: requireNonEmptyString(body?.title, "title", 200),
    body: requireNonEmptyString(body?.body, "body", 10000),
    isEnding: body?.isEnding ?? false,
  };
  if (body?.isEnding !== undefined) parseBoolean(body.isEnding, "isEnding");
  if (includeStoryId) data.storyId = parsePositiveInt(body?.storyId, "storyId");
  return data;
}

router.get("/", async (req, res, next) => {
  try {
    const where = req.query.storyId === undefined
      ? {}
      : { storyId: parsePositiveInt(req.query.storyId, "storyId") };
    const scenes = await prisma.scene.findMany({
      where,
      orderBy: { id: "asc" },
      include: {
        outgoingChoices: {
          orderBy: { id: "asc" },
          include: { toScene: { select: { id: true, title: true } } },
        },
      },
    });
    res.json({ scenes });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const scene = await prisma.scene.create({ data: parseSceneInput(req.body, true) });
    res.status(201).json(scene);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "scene id");
    const scene = await prisma.scene.findUnique({
      where: { id },
      include: {
        story: { select: { id: true, title: true, published: true } },
        outgoingChoices: {
          orderBy: { id: "asc" },
          include: { toScene: { select: { id: true, title: true } } },
        },
        incomingChoices: {
          orderBy: { id: "asc" },
          select: { id: true, label: true, fromSceneId: true },
        },
      },
    });
    if (!scene) throw new HttpError(404, "Scene not found");
    res.json(scene);
  } catch (err) {
    next(err);
  }
});

async function updateScene(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, "scene id");
    const data = {};
    if (req.body?.title !== undefined) {
      data.title = requireNonEmptyString(req.body.title, "title", 200);
    }
    if (req.body?.body !== undefined) {
      data.body = requireNonEmptyString(req.body.body, "body", 10000);
    }
    if (req.body?.isEnding !== undefined) {
      data.isEnding = parseBoolean(req.body.isEnding, "isEnding");
    }
    if (Object.keys(data).length === 0) {
      throw new HttpError(400, "Provide at least one scene field to update");
    }
    const scene = await prisma.scene.update({ where: { id }, data });
    res.json(scene);
  } catch (err) {
    next(err);
  }
}

router.patch("/:id", updateScene);
router.put("/:id", updateScene);

router.delete("/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "scene id");
    const scene = await prisma.scene.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!scene) throw new HttpError(404, "Scene not found");
    const incomingChoices = await prisma.choice.findMany({
      where: { toSceneId: id, fromSceneId: { not: id } },
      include: { fromScene: { select: { id: true, title: true } } },
    });
    if (incomingChoices.length > 0) {
      throw new HttpError(
        409,
        "Scene is the destination of existing choices; update or remove them first",
        {
          incomingChoices: incomingChoices.map((choice) => ({
            id: choice.id,
            choiceId: choice.id,
            label: choice.label,
            fromSceneId: choice.fromSceneId,
            fromScene: choice.fromScene,
          })),
        },
      );
    }
    await prisma.$transaction([
      prisma.choice.deleteMany({ where: { fromSceneId: id } }),
      prisma.scene.delete({ where: { id } }),
    ]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
