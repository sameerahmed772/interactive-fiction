import { Router } from "express";
import { prisma } from "../db.js";
import { requireNonEmptyString, optionalString } from "../utils/validate.js";

const router = Router();

// GET /api/stories — list stories
router.get("/", async (req, res, next) => {
  try {
    const stories = await prisma.story.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { scenes: true } },
      },
    });
    res.json({
      stories,
      page: 1,
      perPage: stories.length || 10,
      total: stories.length,
      totalPages: 1,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/stories — create a new story
router.post("/", async (req, res, next) => {
  try {
    const title = requireNonEmptyString(req.body?.title, "title", 200);
    const summary = optionalString(req.body?.summary, "summary", 1000) ?? "";

    const story = await prisma.story.create({
      data: { title, summary },
    });
    res.status(201).json(story);
  } catch (err) {
    next(err);
  }
});

export default router;