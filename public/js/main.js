import { makeElement, showStatus } from "./api.js";
import { renderStoryList } from "./views/storyList.js";
import { renderStoryEditor } from "./views/storyEditor.js";
import { renderSceneEditor } from "./views/sceneEditor.js";
import { renderPlayer } from "./views/player.js";

const app = document.querySelector("#app");

async function route() {
  const hash = window.location.hash || "#stories";
  const storyEdit = hash.match(/^#stories\/(\d+)\/edit$/);
  const sceneEdit = hash.match(/^#scenes\/(\d+)\/edit$/);
  const playStory = hash.match(/^#play\/(\d+)$/);
  const playResume = hash.match(/^#plays\/(\d+)$/);

  try {
    if (storyEdit) return await renderStoryEditor(app, Number(storyEdit[1]));
    if (sceneEdit) return await renderSceneEditor(app, Number(sceneEdit[1]));
    if (playStory) return await renderPlayer(app, { storyId: Number(playStory[1]) });
    if (playResume) return await renderPlayer(app, { playId: Number(playResume[1]) });
    return await renderStoryList(app);
  } catch (error) {
    showStatus(app, error.message || "The requested page could not be loaded.");
    const back = makeElement("a", { className: "button", href: "#stories", text: "Back to stories" });
    app.appendChild(back);
  }
}

window.addEventListener("hashchange", route);
route();
