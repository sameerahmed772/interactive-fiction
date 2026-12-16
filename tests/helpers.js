import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function createTestContext() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "interactive-fiction-test-"));
  process.env.DATABASE_URL = `file:${path.join(directory, "test.db")}`;
  execFileSync(process.execPath, [
    path.join(root, "node_modules", "prisma", "build", "index.js"),
    "migrate",
    "deploy",
  ], {
    cwd: root,
    env: process.env,
    stdio: "pipe",
  });

  const [{ default: app }, { prisma }] = await Promise.all([
    import("../src/app.js"),
    import("../src/db.js"),
  ]);
  const server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const { port } = server.address();

  return {
    prisma,
    request: (route, options) => fetch(`http://127.0.0.1:${port}${route}`, options),
    async close() {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      await prisma.$disconnect();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

export async function jsonRequest(context, route, { method = "GET", body } = {}) {
  const response = await context.request(route, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
}
