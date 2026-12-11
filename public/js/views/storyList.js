import { apiRequest, makeElement, showStatus } from "../api.js";

export async function renderStoryList(container) {
  let page = 1;
  let search = "";
  let published = "";
  const wrapper = document.createElement("div");
  wrapper.appendChild(makeElement("h1", { text: "Stories" }));

  const createCard = makeElement("section", { className: "card" });
  createCard.appendChild(makeElement("h2", { text: "Create a story" }));
  const feedback = document.createElement("div");
  const form = document.createElement("form");
  const title = document.createElement("input");
  title.type = "text";
  title.required = true;
  title.maxLength = 200;
  title.placeholder = "e.g. The Forgotten Lighthouse";
  const summary = document.createElement("textarea");
  summary.maxLength = 1000;
  summary.placeholder = "A short introduction to your adventure";
  const titleLabel = makeElement("label", { text: "Title" });
  titleLabel.appendChild(title);
  const summaryLabel = makeElement("label", { text: "Summary" });
  summaryLabel.appendChild(summary);
  const createButton = makeElement("button", {
    className: "primary",
    text: "Create story",
    type: "submit",
  });
  form.append(titleLabel, summaryLabel, createButton);
  createCard.append(feedback, form);
  wrapper.appendChild(createCard);

  const filters = makeElement("section", { className: "card inline-field" });
  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.placeholder = "Search title or summary";
  searchInput.setAttribute("aria-label", "Search stories");
  const statusFilter = document.createElement("select");
  statusFilter.setAttribute("aria-label", "Filter by publication status");
  for (const [value, label] of [["", "All stories"], ["true", "Published"], ["false", "Drafts"]]) {
    const option = makeElement("option", { value, text: label });
    statusFilter.appendChild(option);
  }
  const perPageSelect = document.createElement("select");
  perPageSelect.setAttribute("aria-label", "Stories per page");
  for (const size of [5, 10, 20]) {
    perPageSelect.appendChild(makeElement("option", {
      value: String(size),
      text: `${size} per page`,
    }));
  }
  perPageSelect.value = "10";
  const searchButton = makeElement("button", { text: "Filter", type: "button" });
  filters.append(searchInput, statusFilter, perPageSelect, searchButton);
  wrapper.appendChild(filters);
  const list = document.createElement("section");
  const pagination = document.createElement("nav");
  pagination.className = "pagination";
  pagination.setAttribute("aria-label", "Story pages");
  wrapper.append(list, pagination);
  container.replaceChildren(wrapper);

  async function loadStories() {
    showStatus(list, "Loading stories…", "loading");
    const params = new URLSearchParams({
      page: String(page),
      perPage: perPageSelect.value,
    });
    if (search) params.set("q", search);
    if (published) params.set("published", published);
    try {
      const data = await apiRequest(`/api/stories?${params}`);
      if (data.stories.length === 0) {
        list.replaceChildren(makeElement("p", {
          className: "card empty",
          text: search ? "No stories match your search." : "No stories yet. Create your first adventure above.",
        }));
      } else {
        const cards = document.createDocumentFragment();
        for (const story of data.stories) {
          const card = makeElement("article", { className: "card story-card" });
          const info = makeElement("div", { className: "story-info" });
          info.appendChild(makeElement("h3", { text: story.title }));
          const badge = makeElement("span", {
            className: story.published ? "badge published" : "badge",
            text: story.published ? "Published" : "Draft",
          });
          const count = story._count.scenes;
          info.append(badge, makeElement("span", {
            className: "muted",
            text: `  ${count} scene${count === 1 ? "" : "s"}`,
          }));
          info.appendChild(makeElement("p", {
            className: "muted",
            text: story.summary || "No summary provided.",
          }));
          const actions = makeElement("div", { className: "story-actions" });
          actions.appendChild(makeElement("a", {
            className: "button",
            href: `#stories/${story.id}/edit`,
            text: "Edit",
          }));
          actions.appendChild(makeElement("a", {
            className: "button primary",
            href: `#play/${story.id}`,
            text: story.published ? "Play" : "Playtest",
          }));
          const remove = makeElement("button", { className: "danger", text: "Delete", type: "button" });
          remove.addEventListener("click", async () => {
            if (!window.confirm(`Delete “${story.title}” and all its scenes?`)) return;
            remove.disabled = true;
            try {
              await apiRequest(`/api/stories/${story.id}`, { method: "DELETE" });
              await loadStories();
            } catch (error) {
              showStatus(list, error.message);
            } finally {
              remove.disabled = false;
            }
          });
          actions.appendChild(remove);
          card.append(info, actions);
          cards.appendChild(card);
        }
        list.replaceChildren(cards);
      }

      const totalPages = Math.max(1, data.totalPages);
      const pageText = makeElement("span", {
        className: "muted",
        text: `Page ${data.page} of ${totalPages} · ${data.total} total`,
      });
      const previous = makeElement("button", { text: "Previous", type: "button" });
      previous.disabled = page <= 1;
      previous.addEventListener("click", () => { page -= 1; loadStories(); });
      const next = makeElement("button", { text: "Next", type: "button" });
      next.disabled = page >= totalPages;
      next.addEventListener("click", () => { page += 1; loadStories(); });
      pagination.replaceChildren(previous, pageText, next);
    } catch (error) {
      showStatus(list, `Could not load stories: ${error.message}`);
      pagination.replaceChildren();
    }
  }

  searchButton.addEventListener("click", () => {
    search = searchInput.value.trim();
    published = statusFilter.value;
    page = 1;
    loadStories();
  });
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchButton.click();
    }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    createButton.disabled = true;
    feedback.replaceChildren();
    try {
      await apiRequest("/api/stories", {
        method: "POST",
        body: { title: title.value, summary: summary.value },
      });
      title.value = "";
      summary.value = "";
      showStatus(feedback, "Story created.", "success");
      search = "";
      published = "";
      searchInput.value = "";
      statusFilter.value = "";
      page = 1;
      await loadStories();
    } catch (error) {
      showStatus(feedback, error.message);
    } finally {
      createButton.disabled = false;
    }
  });
  await loadStories();
}
