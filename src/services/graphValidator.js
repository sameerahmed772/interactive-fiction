export function validateStoryGraph(story, scenes, choices = []) {
  const sceneIds = new Set(scenes.map((scene) => scene.id));
  const outgoing = new Map(scenes.map((scene) => [scene.id, []]));

  for (const choice of choices) {
    outgoing.get(choice.fromSceneId)?.push(choice.toSceneId);
  }

  const missingStartScene = story.startSceneId == null || !sceneIds.has(story.startSceneId);
  const visited = new Set();
  if (!missingStartScene) {
    const queue = [story.startSceneId];
    visited.add(story.startSceneId);
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      for (const targetId of outgoing.get(queue[cursor]) ?? []) {
        if (sceneIds.has(targetId) && !visited.has(targetId)) {
          visited.add(targetId);
          queue.push(targetId);
        }
      }
    }
  }

  const unreachable = missingStartScene
    ? []
    : scenes
      .filter((scene) => !visited.has(scene.id))
      .map(({ id, title }) => ({ id, title }));
  const deadEnds = scenes
    .filter((scene) => !scene.isEnding && (outgoing.get(scene.id)?.length ?? 0) === 0)
    .map(({ id, title }) => ({ id, title }));

  return {
    valid: !missingStartScene && unreachable.length === 0 && deadEnds.length === 0,
    missingStartScene,
    unreachable,
    deadEnds,
  };
}
