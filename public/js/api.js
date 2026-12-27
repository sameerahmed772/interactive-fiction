export async function apiRequest(path, options = {}) {
  const config = {
    method: options.method ?? "GET",
    headers: { ...options.headers },
  };
  if (options.body !== undefined) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(path, config);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = data.details ?? null;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

export function makeElement(tag, { className, text, type, href, value } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (type !== undefined) node.type = type;
  if (href !== undefined) node.href = href;
  if (value !== undefined) node.value = value;
  return node;
}

export function showStatus(container, message, kind = "error") {
  const status = makeElement("div", {
    className: `status status-${kind}`,
    text: message,
  });
  container.replaceChildren(status);
  return status;
}

export function renderErrorDetails(container, error) {
  showStatus(container, error.message);
  const details = error.details;
  if (!details) return;

  const status = container.firstElementChild;
  for (const [key, title] of [
    ["unreachable", "Unreachable scenes"],
    ["deadEnds", "Non-ending scenes with no choices"],
    ["unreachableScenes", "Unreachable scenes"],
    ["deadEndScenes", "Non-ending scenes with no choices"],
  ]) {
    const scenes = details[key];
    if (!Array.isArray(scenes) || scenes.length === 0) continue;
    const heading = makeElement("strong", { text: `${title}:` });
    const list = document.createElement("ul");
    for (const scene of scenes) {
      list.appendChild(makeElement("li", {
        text: `${scene.title} (scene #${scene.id})`,
      }));
    }
    status.append(heading, list);
  }
  if (details.missingStartScene) {
    status.appendChild(makeElement("p", { text: "Choose a start scene before publishing." }));
  }
}
