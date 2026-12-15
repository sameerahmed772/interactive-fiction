import { prisma } from "../src/db.js";

const seedTitle = "The Lantern of Blackrock";

async function main() {
  const existing = await prisma.story.findFirst({ where: { title: seedTitle } });
  if (existing) {
    console.log(`"${seedTitle}" already exists (id=${existing.id}), skipping seed.`);
    return;
  }

  await prisma.$transaction(async (tx) => {
    const story = await tx.story.create({
      data: {
        title: seedTitle,
        summary: "A storm rolls toward Blackrock Point and the lighthouse beacon has gone dark. Relight it before the ferry strikes the reef.",
      },
    });
    const sceneSpecs = [
      {
        key: "pier",
        title: "Shoreline Pier",
        body: "Rain hammers the slick timber pier. High above on the cliff, Blackrock Lighthouse stands dark while a ferry horn groans out in the fog.",
      },
      {
        key: "ironDoor",
        title: "Iron Door",
        body: "You climb the wet stone steps to the tower base. The heavy iron door sits slightly ajar, swinging gently with each gust of wind.",
      },
      {
        key: "cove",
        title: "Smuggler's Cove",
        body: "Down among the jagged rocks, seawater foams around splintered crates. Inside an overturned barrel, you spot a dry waterproof match tin tucked beside a narrow cave entrance.",
      },
      {
        key: "spiralHall",
        title: "Spiral Hall",
        body: "An iron staircase coils up into pitch blackness. Cold salt air rushes in from a rusted drainage grate near the floor, pointing back toward the cliffs.",
      },
      {
        key: "tideTunnel",
        title: "Tide Tunnel",
        body: "The narrow cave splits in two. A steep stone chute breathes dry air from directly beneath the tower, while the lower passage glitters beside the rising tide.",
      },
      {
        key: "lanternRoom",
        title: "Lantern Room",
        body: "Wind rattles the curved glass panes all around you. The great brass oil lamp is full and intact—only its wick is cold. Below, the ferry's red bow light drifts closer to the reef.",
      },
      {
        key: "floodedVault",
        title: "Flooded Vault",
        body: "A thunderous wave seals the lower passage behind you. You scramble onto a high granite ledge to wait out the night—safe, but helpless as the lighthouse stays dark until dawn.",
        isEnding: true,
      },
      {
        key: "beaconLit",
        title: "Beacon Lit",
        body: "The match catches and the brass wick blooms gold. Slowly the great lens begins to turn, slicing across the storm. Two long horn blasts answer from the harbor—the ferry has cleared the reef.",
        isEnding: true,
      },
    ];
    const scenes = {};
    for (const spec of sceneSpecs) {
      scenes[spec.key] = await tx.scene.create({
        data: {
          storyId: story.id,
          title: spec.title,
          body: spec.body,
          isEnding: spec.isEnding ?? false,
        },
      });
    }

    const choices = [
      ["pier", "Climb the stone steps to the lighthouse door", "ironDoor"],
      ["pier", "Drop down to search the rocky cove", "cove"],
      ["ironDoor", "Push the iron door open and step inside", "spiralHall"],
      ["ironDoor", "Head back down to the shoreline pier", "pier"],
      ["cove", "Pocket the matches and enter the cave tunnel", "tideTunnel"],
      ["cove", "Climb back up to the shoreline pier", "pier"],
      ["spiralHall", "Climb the spiral stairs to the lantern room", "lanternRoom"],
      ["spiralHall", "Slip through the rusted grate toward the cove", "cove"],
      ["tideTunnel", "Scramble up the dry chute into the tower hall", "spiralHall"],
      ["tideTunnel", "Explore the glittering lower passage before high tide", "floodedVault"],
      ["lanternRoom", "Strike a match and relight the great beacon", "beaconLit"],
      ["lanternRoom", "Descend back down to the spiral hall", "spiralHall"],
    ].map(([from, label, to]) => ({
      fromSceneId: scenes[from].id,
      toSceneId: scenes[to].id,
      label,
    }));
    await tx.choice.createMany({ data: choices });
    await tx.story.update({
      where: { id: story.id },
      data: { startSceneId: scenes.pier.id, published: true },
    });
  });
  console.log(`Seeded "${seedTitle}" with 8 scenes and 12 choices.`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
