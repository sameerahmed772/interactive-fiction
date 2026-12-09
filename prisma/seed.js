import { prisma } from "../src/db.js";

async function main() {
  const existingCount = await prisma.story.count();
  if (existingCount > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  const story = await prisma.story.create({
    data: {
      title: "The Dark Cellar (Starter)",
      summary: "A tiny starter story created during Day 1 setup.",
      published: false,
    },
  });

  const cellar = await prisma.scene.create({
    data: {
      storyId: story.id,
      title: "Cellar",
      body: "It is pitch black. You hear water dripping in the distance.",
      isEnding: false,
    },
  });

  await prisma.story.update({
    where: { id: story.id },
    data: { startSceneId: cellar.id },
  });

  console.log("Starter seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });