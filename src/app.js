import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

import storiesRouter from "./routes/stories.js";
import scenesRouter from "./routes/scenes.js";
import choicesRouter from "./routes/choices.js";
import playsRouter from "./routes/plays.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "..", "public");
const app = express();

app.use(express.json({ limit: "100kb" }));
app.use(express.static(publicDir));
app.use("/api/stories", storiesRouter);
app.use("/api/scenes", scenesRouter);
app.use("/api", choicesRouter);
app.use("/api/plays", playsRouter);
app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
