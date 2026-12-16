import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbDir = path.resolve(__dirname, '../../db');

async function runSetup() {
  const dbName = process.env.DB_NAME || 'easycargo_db';
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    console.log('Running schema script 001_schema.sql...');
    const schemaSql = await fs.readFile(path.join(dbDir, '001_schema.sql'), 'utf8');
    await connection.query(schemaSql);

    console.log('Running seed script 002_seed.sql...');
    const seedSql = await fs.readFile(path.join(dbDir, '002_seed.sql'), 'utf8');
    await connection.query(seedSql);

    await connection.query(`USE \`${dbName.replace(/`/g, '')}\``);

    const [users] = await connection.query(
      'SELECT id, staff_id, password_hash FROM users'
    );

    let hashedCount = 0;
    for (const user of users) {
      if (!/^\$2[aby]\$/.test(user.password_hash || '')) {
        const hash = await bcrypt.hash(user.password_hash, 10);
        await connection.query('UPDATE users SET password_hash = ? WHERE id = ?', [
          hash,
          user.id,
        ]);
        hashedCount += 1;
      }
    }

    console.log(
      `Database "${dbName}" initialized successfully. Hashed ${hashedCount} seed user password(s).`
    );
  } finally {
    await connection.end();
  }
}

runSetup().catch((err) => {
  console.error('Database setup failed:', err.message);
  process.exit(1);
});
