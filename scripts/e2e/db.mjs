import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
const db = await PGlite.create();
await new PGLiteSocketServer({ db, port: 55432, host: "127.0.0.1", maxConnections: 20 }).start();
