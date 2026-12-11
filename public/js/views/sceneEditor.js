import { apiRequest, makeElement, showStatus } from "../api.js";
import { renderChoiceEditor } from "./choiceEditor.js";

export async function renderSceneEditor(container, sceneId) {
  showStatus(container, "Loading scene editor…", "loading");
  const scene = await apiRequest(`/api/scenes/${sceneId}`);
  const story = await apiRequest(`/api/stories/${scene.storyId}`);
  const wrapper = document.createElement("div");
  const header = makeElement("div", { className: "toolbar" });
  header.append(
    makeElement("h1", { text: "Scene editor" }),
    makeElement("a", {
      className: "button",
      href: `#stories/${scene.storyId}/edit`,
      text: "Back to story",
    }),
  );
  wrapper.appendChild(header);
  const feedback = document.createElement("div");
  const card = makeElement("section", { className: "card" });
  card.appendChild(makeElement("p", {
    className: "muted",
    text: `${story.title} · Scene #${scene.id}`,
  }));
  const form = document.createElement("form");
  const title = document.createElement("input");
  title.type = "text";
  title.required = true;
  title.maxLength = 200;
  title.value = scene.title;
  const titleLabel = makeElement("label", { text: "Title" });
  titleLabel.appendChild(title);
  const body = document.createElement("textarea");
  body.required = true;
  body.maxLength = 10000;
  body.value = scene.body;
  const bodyLabel = makeElement("label", { text: "Scene text" });
  bodyLabel.appendChild(body);
  const endingLabel = makeElement("label", { className: "checkbox-row" });
  const ending = document.createElement("input");
  ending.type = "checkbox";
  ending.checked = scene.isEnding;
  endingLabel.append(ending, document.createTextNode("This is an ending"));
  const save = makeElement("button", { className: "primary", text: "Save scene", type: "submit" });
  form.append(titleLabel, bodyLabel, endingLabel, save);
  card.append(feedback, form);
  wrapper.appendChild(card);
  const choicesContainer = document.createElement("section");
  wrapper.appendChild(choicesContainer);
  container.replaceChildren(wrapper);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    save.disabled = true;
    try {
      Object.assign(scene, await apiRequest(`/api/scenes/${sceneId}`, {
        method: "PATCH",
        body: { title: title.value, body: body.value, isEnding: ending.checked },
      }));
      showStatus(feedback, "Scene saved.", "success");
    } catch (error) {
      showStatus(feedback, error.message);
    } finally {
      save.disabled = false;
    }
  });

  await renderChoiceEditor(choicesContainer, scene, story.scenes, async () => {
    const [updatedScene, updatedStory] = await Promise.all([
      apiRequest(`/api/scenes/${sceneId}`),
      apiRequest(`/api/stories/${scene.storyId}`),
    ]);
    Object.assign(scene, updatedScene);
    story.scenes = updatedStory.scenes;
  });
}
