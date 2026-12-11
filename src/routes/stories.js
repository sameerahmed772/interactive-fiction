import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import { validateStoryGraph } from "../services/graphValidator.js";
import {
  optionalString,
  parsePositiveInt,
  requireNonEmptyString,
} from "../utils/validate.js";

const router = Router();
const MAX_PER_PAGE = 50;

function parseSceneInput(body) {
  const title = requireNonEmptyString(body?.title, "title", 200);
  const sceneBody = requireNonEmptyString(body?.body, "body", 10000);
  if (body?.isEnding !== undefined && typeof body.isEnding !== "boolean") {
    throw new HttpError(400, "isEnding must be a boolean");
  }
  return { title, body: sceneBody, isEnding: body?.isEnding ?? false };
}

router.get("/", async (req, res, next) => {
  try {
    const page = req.query.page === undefined || req.query.page === ""
      ? 1
      : parsePositiveInt(req.query.page, "page");
    const requestedPerPage = req.query.perPage === undefined || req.query.perPage === ""
      ? 10
      : parsePositiveInt(req.query.perPage, "perPage");
    const perPage = Math.min(requestedPerPage, MAX_PER_PAGE);
    const search = optionalString(req.query.q ?? req.query.search, "q", 200);
    let published;
    if (req.query.published !== undefined && req.query.published !== "") {
      if (req.query.published === "true") published = true;
      else if (req.query.published === "false") published = false;
      else throw new HttpError(400, "published must be 'true' or 'false'");
    }
    const where = {
      ...(search ? {
        OR: [
          { title: { contains: search } },
          { summary: { contains: search } },
        ],
      } : {}),
      ...(published === undefined ? {} : { published }),
    };
    const [total, stories] = await Promise.all([
      prisma.story.count({ where }),
      prisma.story.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: { _count: { select: { scenes: true } } },
      }),
    ]);

    res.json({
      stories,
      page,
      perPage,
      total,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const title = requireNonEmptyString(req.body?.title, "title", 200);
    const summary = optionalString(req.body?.summary, "summary", 1000) ?? "";
    const story = await prisma.story.create({ data: { title, summary } });
    res.status(201).json(story);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/scenes", async (req, res, next) => {
  try {
    const storyId = parsePositiveInt(req.params.id, "story id");
    const story = await prisma.story.findUnique({ where: { id: storyId }, select: { id: true } });
    if (!story) throw new HttpError(404, "Story not found");
    const scenes = await prisma.scene.findMany({
      where: { storyId },
      orderBy: { id: "asc" },
      include: { _count: { select: { outgoingChoices: true, incomingChoices: true } } },
    });
    res.json(scenes);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/scenes", async (req, res, next) => {
  try {
    const storyId = parsePositiveInt(req.params.id, "story id");
    const story = await prisma.story.findUnique({ where: { id: storyId }, select: { id: true } });
    if (!story) throw new HttpError(404, "Story not found");
    const scene = await prisma.scene.create({
      data: { storyId, ...parseSceneInput(req.body) },
    });
    res.status(201).json(scene);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "story id");
    const story = await prisma.story.findUnique({
      where: { id },
      include: {
        scenes: {
          orderBy: { id: "asc" },
          include: {
            _count: { select: { outgoingChoices: true, incomingChoices: true } },
          },
        },
        startScene: true,
      },
    });
    if (!story) throw new HttpError(404, "Story not found");
    res.json(story);
  } catch (err) {
    next(err);
  }
});

async function updateStory(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, "story id");
    const existing = await prisma.story.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Story not found");

    const data = {};
    if (req.body?.title !== undefined) {
      data.title = requireNonEmptyString(req.body.title, "title", 200);
    }
    if (req.body?.summary !== undefined) {
      data.summary = optionalString(req.body.summary, "summary", 1000);
    }
    if (req.body?.startSceneId !== undefined) {
      if (req.body.startSceneId === null || req.body.startSceneId === "") {
        data.startSceneId = null;
      } else {
        const startSceneId = parsePositiveInt(req.body.startSceneId, "startSceneId");
        const scene = await prisma.scene.findFirst({
          where: { id: startSceneId, storyId: id },
          select: { id: true },
        });
        if (!scene) throw new HttpError(400, "startSceneId must belong to this story");
        data.startSceneId = startSceneId;
      }
    }
    if (req.body?.published !== undefined) {
      if (req.body.published !== false) {
        throw new HttpError(400, "Use POST /api/stories/:id/publish to publish a story");
      }
      data.published = false;
    }
    if (Object.keys(data).length === 0) {
      throw new HttpError(400, "Provide at least one field to update");
    }

    res.json(await prisma.story.update({ where: { id }, data }));
  } catch (err) {
    next(err);
  }
}

router.patch("/:id", updateStory);
router.put("/:id", updateStory);

router.post("/:id/publish", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "story id");
    const story = await prisma.story.findUnique({
      where: { id },
      include: { scenes: { orderBy: { id: "asc" } } },
    });
    if (!story) throw new HttpError(404, "Story not found");
    const choices = await prisma.choice.findMany({
      where: { fromScene: { storyId: id } },
      select: { fromSceneId: true, toSceneId: true },
    });
    const validation = validateStoryGraph(story, story.scenes, choices);
    if (!validation.valid) {
      throw new HttpError(409, "This story cannot be published", {
        missingStartScene: validation.missingStartScene,
        unreachable: validation.unreachable,
        deadEnds: validation.deadEnds,
      });
    }

    res.json(await prisma.story.update({
      where: { id },
      data: { published: true },
    }));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, "story id");
    const existing = await prisma.story.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpError(404, "Story not found");
    await prisma.$transaction([
      prisma.choice.deleteMany({
        where: {
          OR: [
            { fromScene: { storyId: id } },
            { toScene: { storyId: id } },
          ],
        },
      }),
      prisma.story.delete({ where: { id } }),
    ]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
