import { resolve } from 'node:path';
import { openDatabase } from './db.js';
import { loadLocalEnv } from './env.js';
import { clearDatabase, seedDatabase } from './seed-data.js';

loadLocalEnv();

const args = new Set(process.argv.slice(2));
const dbPath = process.env.DATABASE_PATH || resolve(process.cwd(), 'data', 'ledger.db');
const db = openDatabase(dbPath);

try {
  if (args.has('--clear')) {
    clearDatabase(db);
    console.log(`已清空全部往来数据：${dbPath}`);
  } else {
    const result = seedDatabase(db, { reset: args.has('--reset') });
    if (result.seeded) {
      console.log(`已写入示例账目：${result.contacts} 位对象，${result.records} 笔往来。`);
      console.log(`数据库位置：${dbPath}`);
    } else {
      console.log(
        `数据库已有 ${result.existingContacts} 位对象、${result.existingRecords} 笔往来，未写入示例数据。`,
      );
      console.log('如需重置为示例账目，请运行：npm run seed -- --reset');
    }
  }
} finally {
  db.close();
}
