# Interactive Fiction

A full-stack choose-your-own-adventure editor and player. Create stories and scenes, connect them with choices, validate and publish a story, then play through a server-managed session.

## Demo video

We uploaded it in the Moodle file submission.

## Stack and scope

- Node.js 20.19+ or 22+, Express 4, and ES modules
- SQLite through Prisma 7 and `@prisma/adapter-better-sqlite3`
- Vanilla JavaScript, HTML, and CSS
- Automated tests with `node:test` and `node:assert`

Accounts, permissions, uploads, rich-text editing, and a graph-canvas editor are out of scope.

## Run locally

```bash
npm install
npm run setup
npm start
```

Open [http://localhost:3000](http://localhost:3000). Setup generates Prisma Client, applies the checked-in migration, and seeds **The Lantern of Blackrock**. The seed checks for that title and does not add a duplicate when setup is rerun.

The default database is `file:./dev.db`. Copy `.env.example` to `.env` to set `DATABASE_URL` or `PORT`; `.env` and SQLite database files are ignored by Git.

Run the unit and HTTP integration tests with:

```bash
npm test
```

Integration tests migrate isolated temporary SQLite databases, so they do not clean or overwrite the local development database.

## Use the app

1. Create a story, add scenes, and set its start scene.
2. Edit each scene and add choices to scenes in the same story.
3. Publish to validate the graph, or playtest the draft before publishing.
4. Play a story through to an ending. The playthrough ID is kept in the URL, so refreshing resumes from the server-stored current scene.

The seeded Blackrock story contains eight reachable scenes, twelve choices, loops, and two endings.

## API

All bodies are JSON. IDs must be positive integers. Story listing accepts `q` (also `search`), `published=true|false`, `page`, and `perPage`; `perPage` is capped at 50.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/stories` | Search/filter and paginate stories |
| `POST` | `/api/stories` | Create a story (`201`) |
| `GET` | `/api/stories/:id` | Read a story and its scenes |
| `PATCH` | `/api/stories/:id` | Update title, summary, start scene, or set `published: false` |
| `DELETE` | `/api/stories/:id` | Delete story and related choices transactionally (`204`) |
| `GET` | `/api/stories/:id/scenes` | List a story's scenes |
| `POST` | `/api/stories/:id/scenes` | Create a scene (`201`) |
| `POST` | `/api/stories/:id/publish` | Validate and publish; broken graphs return `409` |
| `GET` | `/api/scenes/:id` | Read a scene |
| `PATCH` | `/api/scenes/:id` | Update title, body, or ending state |
| `DELETE` | `/api/scenes/:id` | Delete safely; scenes targeted by other choices return `409` |
| `POST` | `/api/scenes/:id/choices` | Create a choice; cross-story destinations return `400` |
| `PATCH` | `/api/choices/:id` | Update a choice with the same-story check |
| `DELETE` | `/api/choices/:id` | Delete a choice (`204`) |
| `POST` | `/api/plays` | Start or playtest a story with a start scene (`201`) |
| `GET` | `/api/plays/:id` | Read the server-stored playthrough and legal choices |
| `POST` | `/api/plays/:id/choices` | Advance only through a choice from the current scene |

`PUT` aliases are also supported for story, scene, and choice updates. Scenes can additionally be created/listed through `/api/scenes` with `storyId`.

Errors use `400` for invalid input, `404` for missing records, and `409` for resource-state conflicts. Publish conflicts return `details.missingStartScene`, `details.unreachable`, and `details.deadEnds`, each scene represented by `{ id, title }`. Scene deletion conflicts include the blocking incoming choices.

## Integrity and architecture

- `Story.startSceneId` is a nullable unique foreign key. It guarantees at most one start scene for a story and remains nullable while a story is being authored.
- `Choice` has two named relations to `Scene` (`SceneOutgoingChoices` and `SceneIncomingChoices`) to distinguish its source and destination foreign keys.
- Story-to-scene and choice-source relations cascade. Choice destinations restrict scene deletion; the API checks references first and returns a descriptive `409`. Deleting a story removes its related choices and story transactionally. Deleting a start scene clears the start pointer.
- Playthroughs store `currentSceneId` in SQLite. The API checks that a submitted choice leaves that scene and belongs to the same story, then conditionally updates the stored scene to reject stale concurrent moves.
- Publishing uses breadth-first search with a visited set and queue index (`O(V + E)`). It requires a start scene, reachability of every scene, and at least one outgoing choice from every non-ending scene.
- Drafts can be played for author preview. Publishing is not required to start a playthrough.

### Three server-side rules

1. A choice destination must belong to the same story as its source; otherwise the API returns `400`.
2. A move must leave the playthrough's server-stored current scene; otherwise it returns `409` and does not advance.
3. Publication requires a valid start, no unreachable scenes, and no non-ending dead ends; otherwise it returns `409` with the offending scene lists.

## Team feature ownership

- **Sameer Ahmed (Partner A):** initial project/schema foundation, Story and Scene APIs, graph validation, Story List/Editor/Scene Editor, and related tests.
- **Demod (Partner B):** Choice and Playthrough APIs, Rules 1 and 2, the Blackrock seed story, Choice Editor/Player, and related tests.

Both feature areas are integrated in this working tree. No remote push has been made.

## Demo and defense walkthrough

For a 3–5 minute recording:

1. Show the seeded Blackrock story and play it through a couple of scenes.
2. Create a draft with a start scene, a dead end, and an unreachable scene; publish to show the `409` diagnostics.
3. Connect the scenes, mark the ending, publish successfully, then play through to an ending.
4. Refresh mid-play to show the URL resumes the server-stored playthrough.
5. Explain the three rules and why `Choice` uses two named relations to `Scene`.

Defense points: `400` represents invalid input (a cross-story choice); `404` means a record does not exist; `409` means an otherwise valid action conflicts with the current graph or playthrough state. BFS is cycle-safe because each scene is visited once.

## Known limitation

Editing a published story's scenes or choices does not automatically unpublish it. Revalidate and publish again after graph changes.
