import { apiRequest, makeElement, renderErrorDetails, showStatus } from "../api.js";

export async function renderStoryEditor(container, storyId) {
  showStatus(container, "Loading story editor…", "loading");
  const story = await apiRequest(`/api/stories/${storyId}`);
  const wrapper = document.createElement("div");
  const toolbar = makeElement("div", { className: "toolbar" });
  toolbar.append(
    makeElement("h1", { text: "Story editor" }),
    makeElement("a", { className: "button", href: "#stories", text: "All stories" }),
    makeElement("a", {
      className: "button primary",
      href: `#play/${storyId}`,
      text: story.published ? "Play story" : "Playtest draft",
    }),
    makeElement("span", {
      className: story.published ? "badge published" : "badge",
      text: story.published ? "Published" : "Draft",
    }),
  );
  wrapper.appendChild(toolbar);
  const feedback = document.createElement("div");
  const details = makeElement("section", { className: "card" });
  details.appendChild(makeElement("h2", { text: "Story details" }));
  const form = document.createElement("form");
  const title = document.createElement("input");
  title.type = "text";
  title.required = true;
  title.maxLength = 200;
  title.value = story.title;
  const summary = document.createElement("textarea");
  summary.maxLength = 1000;
  summary.value = story.summary;
  const titleLabel = makeElement("label", { text: "Title" });
  titleLabel.appendChild(title);
  const summaryLabel = makeElement("label", { text: "Summary" });
  summaryLabel.appendChild(summary);
  const startSelect = document.createElement("select");
  const noStart = makeElement("option", { value: "", text: "Choose a start scene" });
  startSelect.appendChild(noStart);
  for (const scene of story.scenes) {
    const option = makeElement("option", { value: String(scene.id), text: scene.title });
    option.selected = scene.id === story.startSceneId;
    startSelect.appendChild(option);
  }
  const startLabel = makeElement("label", { text: "Start scene" });
  startLabel.appendChild(startSelect);
  const saveButton = makeElement("button", { className: "primary", text: "Save story", type: "submit" });
  form.append(titleLabel, summaryLabel, startLabel, saveButton);
  details.append(feedback, form);
  wrapper.appendChild(details);

  const sceneCard = makeElement("section", { className: "card" });
  const sceneHeader = makeElement("div", { className: "toolbar" });
  const sceneCount = makeElement("span", {
    className: "muted",
    text: `${story.scenes.length} total`,
  });
  sceneHeader.append(
    makeElement("h2", { text: "Scenes" }),
    sceneCount,
  );
  sceneCard.appendChild(sceneHeader);
  const sceneFeedback = document.createElement("div");
  sceneCard.appendChild(sceneFeedback);
  const sceneForm = document.createElement("form");
  const sceneTitle = document.createElement("input");
  sceneTitle.type = "text";
  sceneTitle.required = true;
  sceneTitle.maxLength = 200;
  sceneTitle.placeholder = "New scene title";
  const titleField = makeElement("label", { text: "Title" });
  titleField.appendChild(sceneTitle);
  const sceneBody = document.createElement("textarea");
  sceneBody.required = true;
  sceneBody.maxLength = 10000;
  sceneBody.placeholder = "What happens in this scene?";
  const bodyField = makeElement("label", { text: "Scene text" });
  bodyField.appendChild(sceneBody);
  const endingLabel = makeElement("label", { className: "checkbox-row" });
  const ending = document.createElement("input");
  ending.type = "checkbox";
  endingLabel.append(ending, document.createTextNode("This is an ending"));
  const addButton = makeElement("button", { className: "primary", text: "Add scene", type: "submit" });
  sceneForm.append(titleField, bodyField, endingLabel, addButton);
  const sceneList = document.createElement("div");
  sceneCard.append(sceneForm, sceneList);
  wrapper.appendChild(sceneCard);

  const publishCard = makeElement("section", { className: "card" });
  publishCard.appendChild(makeElement("h2", { text: "Publish" }));
  publishCard.appendChild(makeElement("p", {
    className: "muted",
    text: "A story can publish when every scene is reachable and each non-ending scene has a choice.",
  }));
  const publishFeedback = document.createElement("div");
  const publishButton = makeElement("button", {
    className: "primary",
    text: story.published ? "Validate and publish again" : "Publish story",
    type: "button",
  });
  publishCard.append(publishFeedback, publishButton);
  if (story.published) {
    const unpublishButton = makeElement("button", {
      text: "Unpublish",
      type: "button",
    });
    unpublishButton.addEventListener("click", async () => {
      unpublishButton.disabled = true;
      try {
        await apiRequest(`/api/stories/${storyId}`, {
          method: "PATCH",
          body: { published: false },
        });
        await renderStoryEditor(container, storyId);
      } catch (error) {
        showStatus(publishFeedback, error.message);
      } finally {
        unpublishButton.disabled = false;
      }
    });
    publishCard.appendChild(unpublishButton);
  }
  wrapper.appendChild(publishCard);
  container.replaceChildren(wrapper);

  function drawScenes() {
    sceneCount.textContent = `${story.scenes.length} total`;
    const fragment = document.createDocumentFragment();
    for (const scene of story.scenes) {
      const row = makeElement("div", { className: "scene-row" });
      const info = makeElement("div");
      const badges = makeElement("div", { className: "scene-meta" });
      badges.appendChild(makeElement("span", {
        className: "muted",
        text: `${scene._count.outgoingChoices} choice${scene._count.outgoingChoices === 1 ? "" : "s"}`,
      }));
      if (story.startSceneId === scene.id) {
        badges.appendChild(makeElement("span", { className: "badge start", text: "Start" }));
      }
      if (scene.isEnding) badges.appendChild(makeElement("span", { className: "badge ending", text: "Ending" }));
      info.append(makeElement("strong", { text: scene.title }), badges);
      row.append(
        info,
        makeElement("a", {
          className: "button",
          href: `#scenes/${scene.id}/edit`,
          text: "Edit scene & choices",
        }),
      );
      const remove = makeElement("button", {
        className: "danger",
        text: "Delete scene",
        type: "button",
      });
      remove.addEventListener("click", async () => {
        if (!window.confirm(`Delete “${scene.title}”?`)) return;
        remove.disabled = true;
        sceneFeedback.replaceChildren();
        try {
          await apiRequest(`/api/scenes/${scene.id}`, { method: "DELETE" });
          story.scenes = story.scenes.filter((item) => item.id !== scene.id);
          if (story.startSceneId === scene.id) story.startSceneId = null;
          startSelect.querySelector(`option[value="${scene.id}"]`)?.remove();
          drawScenes();
        } catch (error) {
          showStatus(sceneFeedback, error.message);
          const incoming = error.details?.incomingChoices;
          if (Array.isArray(incoming) && incoming.length > 0) {
            const status = sceneFeedback.firstElementChild;
            const list = document.createElement("ul");
            for (const choice of incoming) {
              list.appendChild(makeElement("li", {
                text: `${choice.label} (from scene #${choice.fromSceneId})`,
              }));
            }
            status.appendChild(list);
          }
        } finally {
          remove.disabled = false;
        }
      });
      row.appendChild(remove);
      if (story.startSceneId !== scene.id) {
        const setStart = makeElement("button", {
          text: "Set start",
          type: "button",
        });
        setStart.addEventListener("click", async () => {
          setStart.disabled = true;
          try {
            const updated = await apiRequest(`/api/stories/${storyId}`, {
              method: "PATCH",
              body: { startSceneId: scene.id },
            });
            Object.assign(story, updated);
            startSelect.value = String(scene.id);
            drawScenes();
          } catch (error) {
            showStatus(sceneFeedback, error.message);
          } finally {
            setStart.disabled = false;
          }
        });
        row.appendChild(setStart);
      }
      fragment.appendChild(row);
    }
    if (story.scenes.length === 0) {
      fragment.appendChild(makeElement("p", { className: "empty", text: "Add your first scene above." }));
    }
    sceneList.replaceChildren(fragment);
  }
  drawScenes();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    feedback.replaceChildren();
    try {
      const updated = await apiRequest(`/api/stories/${storyId}`, {
        method: "PATCH",
        body: {
          title: title.value,
          summary: summary.value,
          startSceneId: startSelect.value ? Number(startSelect.value) : null,
        },
      });
      Object.assign(story, updated);
      showStatus(feedback, "Story details saved.", "success");
      drawScenes();
    } catch (error) {
      showStatus(feedback, error.message);
    } finally {
      saveButton.disabled = false;
    }
  });

  sceneForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    addButton.disabled = true;
    try {
      const scene = await apiRequest(`/api/stories/${storyId}/scenes`, {
        method: "POST",
        body: {
          title: sceneTitle.value,
          body: sceneBody.value,
          isEnding: ending.checked,
        },
      });
      const isFirstScene = story.scenes.length === 0;
      if (isFirstScene) {
        const updated = await apiRequest(`/api/stories/${storyId}`, {
          method: "PATCH",
          body: { startSceneId: scene.id },
        });
        Object.assign(story, updated);
        startSelect.appendChild(makeElement("option", {
          value: String(scene.id),
          text: scene.title,
        }));
        startSelect.value = String(scene.id);
      }
      story.scenes.push({ ...scene, _count: { outgoingChoices: 0, incomingChoices: 0 } });
      if (!isFirstScene) {
        startSelect.appendChild(makeElement("option", {
          value: String(scene.id),
          text: scene.title,
        }));
      }
      sceneTitle.value = "";
      sceneBody.value = "";
      ending.checked = false;
      drawScenes();
    } catch (error) {
      showStatus(feedback, error.message);
    } finally {
      addButton.disabled = false;
    }
  });

  publishButton.addEventListener("click", async () => {
    publishButton.disabled = true;
    publishFeedback.replaceChildren();
    try {
      await apiRequest(`/api/stories/${storyId}/publish`, { method: "POST" });
      await renderStoryEditor(container, storyId);
    } catch (error) {
      renderErrorDetails(publishFeedback, error);
    } finally {
      publishButton.disabled = false;
    }
  });
}
