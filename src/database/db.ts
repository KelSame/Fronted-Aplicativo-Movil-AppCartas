import { openDatabaseAsync } from 'expo-sqlite';

let db: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;

export const getDatabase = async () => {
  if (!db) {
    db = await openDatabaseAsync('cartas.db');
  }
  return db;
};
