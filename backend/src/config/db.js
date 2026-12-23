import mysql from "mysql2/promise";
import { dbConfig, database } from "./env.js";
export { database };
export const options = {
  allowPublicKeyRetrieval: true,
  ...dbConfig,
  dateStrings: true,
  timezone: "Z",
};
export const pool = mysql.createPool({
  ...options,
  database,
  connectionLimit: 8,
});
export async function transaction(work) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    // Una familia pequeña permite serializar la generación y los cambios de plan.
    await db.query("SELECT id FROM users ORDER BY id FOR UPDATE");
    const result = await work(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}
