import { apiRequest, makeElement, showStatus } from "../api.js";

export async function renderChoiceEditor(container, scene, storyScenes, onChanged) {
  const card = makeElement("section", { className: "card" });
  card.appendChild(makeElement("h2", { text: "Choices" }));
  card.appendChild(makeElement("p", {
    className: "muted",
    text: "Choices must point to a scene in this story. Every non-ending scene needs at least one.",
  }));
  const feedback = document.createElement("div");
  const choiceList = document.createElement("div");
  const form = makeElement("form", { className: "choice-form" });
  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.required = true;
  labelInput.maxLength = 300;
  labelInput.placeholder = "Choice text";
  const labelField = makeElement("label", { text: "Choice text" });
  labelField.appendChild(labelInput);
  const destination = document.createElement("select");
  const destinationField = makeElement("label", { text: "Destination" });
  destinationField.appendChild(destination);
  const add = makeElement("button", { className: "primary", text: "Add choice", type: "submit" });
  form.append(labelField, destinationField, add);
  card.append(feedback, choiceList, form);
  container.replaceChildren(card);

  for (const option of storyScenes) {
    destination.appendChild(makeElement("option", {
      value: String(option.id),
      text: option.title,
    }));
  }

  async function loadChoices() {
    showStatus(choiceList, "Loading choices…", "loading");
    let choices;
    try {
      ({ choices } = await apiRequest(`/api/scenes/${scene.id}/choices`));
    } catch (error) {
      showStatus(choiceList, `Could not load choices: ${error.message}`);
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const choice of choices) {
      const row = makeElement("div", { className: "choice-row" });
      const fields = makeElement("div", { className: "choice-form" });
      const text = document.createElement("input");
      text.type = "text";
      text.required = true;
      text.maxLength = 300;
      text.value = choice.label;
      text.setAttribute("aria-label", "Choice text");
      const to = document.createElement("select");
      to.setAttribute("aria-label", "Choice destination");
      for (const option of storyScenes) {
        const optionNode = makeElement("option", {
          value: String(option.id),
          text: option.title,
        });
        optionNode.selected = option.id === choice.toSceneId;
        to.appendChild(optionNode);
      }
      const save = makeElement("button", { text: "Save", type: "button" });
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          await apiRequest(`/api/choices/${choice.id}`, {
            method: "PATCH",
            body: { label: text.value, toSceneId: Number(to.value) },
          });
          showStatus(feedback, "Choice updated.", "success");
          await onChanged();
        } catch (error) {
          showStatus(feedback, error.message);
        } finally {
          save.disabled = false;
        }
      });
      const remove = makeElement("button", { className: "danger", text: "Delete", type: "button" });
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await apiRequest(`/api/choices/${choice.id}`, { method: "DELETE" });
          showStatus(feedback, "Choice deleted.", "success");
          await loadChoices();
          await onChanged();
        } catch (error) {
          showStatus(feedback, error.message);
        } finally {
          remove.disabled = false;
        }
      });
      fields.append(text, to, save);
      row.append(fields, remove);
      fragment.appendChild(row);
    }
    if (choices.length === 0) {
      fragment.appendChild(makeElement("p", { className: "empty", text: "No choices yet." }));
    }
    choiceList.replaceChildren(fragment);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    add.disabled = true;
    try {
      await apiRequest(`/api/scenes/${scene.id}/choices`, {
        method: "POST",
        body: { label: labelInput.value, toSceneId: Number(destination.value) },
      });
      labelInput.value = "";
      showStatus(feedback, "Choice added.", "success");
      await loadChoices();
      await onChanged();
    } catch (error) {
      showStatus(feedback, error.message);
    } finally {
      add.disabled = false;
    }
  });

  await loadChoices();
}
