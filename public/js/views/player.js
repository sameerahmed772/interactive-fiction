import { apiRequest, makeElement, showStatus } from "../api.js";

export async function renderPlayer(container, { storyId, playId }) {
  showStatus(container, playId ? "Loading playthrough…" : "Starting story…", "loading");
  let state;
  if (playId) {
    state = await apiRequest(`/api/plays/${playId}`);
  } else {
    state = await apiRequest("/api/plays", {
      method: "POST",
      body: { storyId },
    });
    window.history.replaceState(null, "", `#plays/${state.id}`);
  }

  const wrapper = document.createElement("div");
  const header = makeElement("div", { className: "toolbar" });
  header.append(
    makeElement("a", { className: "button", href: "#stories", text: "All stories" }),
    makeElement("span", {
      className: "muted",
      text: `${state.story.title} · Play #${state.id}`,
    }),
  );
  const content = makeElement("article", { className: "card player-card" });
  wrapper.append(header, content);
  container.replaceChildren(wrapper);

  function draw(current) {
    const scene = current.currentScene;
    const title = makeElement("h1", { text: scene.title });
    const body = makeElement("p", { className: "player-body", text: scene.body });
    const meta = makeElement("p", {
      className: "muted",
      text: `Scene #${scene.id}${current.story.published ? "" : " · Draft playtest"}`,
    });
    const choices = makeElement("div", { className: "player-choices" });
    const footer = makeElement("div", { className: "row" });
    const restart = makeElement("button", {
      className: "primary",
      text: current.finished ? "Play again" : "Restart",
      type: "button",
    });
    restart.addEventListener("click", async () => {
      restart.disabled = true;
      try {
        const newState = await apiRequest("/api/plays", {
          method: "POST",
          body: { storyId: current.story.id },
        });
        window.history.replaceState(null, "", `#plays/${newState.id}`);
        header.lastElementChild.textContent = `${newState.story.title} · Play #${newState.id}`;
        draw(newState);
      } catch (error) {
        showStatus(choices, error.message);
      } finally {
        restart.disabled = false;
      }
    });
    footer.appendChild(restart);
    if (current.finished) {
      choices.appendChild(makeElement("p", {
        className: "status status-success",
        text: "The End. Your choices brought this story to its conclusion.",
      }));
    } else {
      for (const choice of current.choices) {
        const button = makeElement("button", { text: choice.label, type: "button" });
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            const next = await apiRequest(`/api/plays/${current.id}/choices`, {
              method: "POST",
              body: { choiceId: choice.id },
            });
            draw(next);
          } catch (error) {
            showStatus(choices, error.message);
            button.disabled = false;
          }
        });
        choices.appendChild(button);
      }
      if (current.choices.length === 0) {
        choices.append(
          makeElement("p", {
            className: "status status-error",
            text: "This scene has no outgoing choices and is not marked as an ending.",
          }),
          makeElement("a", {
            className: "button",
            href: `#scenes/${scene.id}/edit`,
            text: "Edit this scene",
          }),
        );
      }
    }
    content.replaceChildren(meta, title, body, choices, footer);
  }

  draw(state);
}
