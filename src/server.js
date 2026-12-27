import "dotenv/config";
import app from "./app.js";
import { prisma } from "./db.js";

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, () => {
  console.log(`Interactive Fiction running at http://localhost:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}
