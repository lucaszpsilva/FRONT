import Database from "@tauri-apps/plugin-sql";

let db: Database | null = null;

export async function getDatabase(): Promise<Database> {
  if (db) return db;

  // Conecta ao banco SQLite local (cria automaticamente se não existir)
  db = await Database.load("sqlite:frontpdv.db");

  //   LICENÇA

  await db.execute(`
  CREATE TABLE IF NOT EXISTS licenca (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chave TEXT NOT NULL UNIQUE,
    ativada_em TEXT DEFAULT (datetime('now', 'localtime'))
  )
`);
  return db;
}
