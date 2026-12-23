import { resolve } from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { loadLocalEnv } from './env.js';

loadLocalEnv();

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || '127.0.0.1';
const dbPath = process.env.DATABASE_PATH || resolve(process.cwd(), 'data', 'ledger.db');
const db = openDatabase(dbPath);
const app = createApp(db);

const server = app.listen(port, host, () => {
  const mode = process.env.NODE_ENV === 'production' ? '生产模式' : '开发模式';
  console.log(`礼尚（${mode}）已启动：http://${host}:${port}`);
  console.log(`数据库：${dbPath}`);
});

let closing = false;
function shutdown(): void {
  if (closing) return;
  closing = true;
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
