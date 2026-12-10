# Interactive Fiction

A full-stack choose-your-own-adventure story editor and player built with Node.js, Express, SQLite, Prisma 7, and vanilla JavaScript. Authors can write branching stories, manage scenes and choices, validate story structure before publishing, and let players experience stories one scene at a time with server-enforced rules.

---

## Tech Stack

- **Front End:** Vanilla JavaScript (ES modules), semantic HTML5, CSS3 (no UI frameworks)
- **Back End:** Node.js (`"type": "module"`), Express 4
- **Database:** SQLite with Prisma 7 (`@prisma/adapter-better-sqlite3`)
- **Testing:** Built-in Node.js test runner (`node:test` and `node:assert`)

---

## Setup & Running Locally (From a Clean Clone)

### Prerequisites
- **Node.js** v20.19+ or v22+
- **npm** and **Git**

### Quick Start

```bash
git clone [https://github.com/sameerahmed772/interactive-fiction.git](https://github.com/sameerahmed772/interactive-fiction.git)
cd interactive-fiction
npm install
npm run setup
npm start