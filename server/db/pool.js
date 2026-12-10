import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

let pool = null;

export function getDbConfig() {
  return {
    host: (process.env.MYSQL_HOST || 'localhost').trim(),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: (process.env.MYSQL_USER || 'root').trim(),
    password: process.env.MYSQL_PASSWORD ?? '',
    database: (process.env.MYSQL_DATABASE || 'academy_erp_finance').trim(),
  };
}

export async function ensureDatabaseExists() {
  const cfg = getDbConfig();
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    charset: 'utf8mb4',
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await conn.end();
  }
}

export function getPool() {
  if (!pool) {
    const cfg = getDbConfig();
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 15,
      queueLimit: 0,
      charset: 'utf8mb4',
      decimalNumbers: true,
      dateStrings: ['DATE'],
    });
  }
  return pool;
}

export async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

export async function withTransaction(callback) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function testDbConnection() {
  try {
    const rows = await query('SELECT 1 AS ok, DATABASE() AS db');
    return { ok: true, database: rows[0]?.db };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
