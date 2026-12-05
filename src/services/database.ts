import Database from "@tauri-apps/plugin-sql";

let db: Database | null = null;

export async function getDatabase(): Promise<Database> {
  if (db) return db;

  // Conecta ao banco SQLite local (cria automaticamente se não existir)
  db = await Database.load("sqlite:front.db");

  //   LICENÇA

  await db.execute(`
  CREATE TABLE IF NOT EXISTS licenca (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chave TEXT NOT NULL UNIQUE,
    ativada_em TEXT DEFAULT (datetime('now', 'localtime'))
  )
`);

  // USUARIOS

  await db.execute(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      login TEXT NOT NULL UNIQUE,
      senha TEXT NOT NULL,
      pin_autorizacao TEXT, -- PIN para autorizar descontos no caixa
      cpf TEXT,  -- Documento do funcionário, salva apenas números
      codigo_funcionario TEXT, -- Código do funcionario para login rapido
      comissao REAL DEFAULT 0, -- Porcentagem de comissão sobre vendas
      tipo TEXT NOT NULL DEFAULT 'operador' CHECK(tipo IN ('admin', 'operador')),
      ativo INTEGER DEFAULT 1,
      criado_em TEXT DEFAULT (datetime('now', 'localtime')),
      atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
    )
  `);

  // CRIA O ADMIN SE A TABELA ESTIVER VAZIA
  const checkAdmin = await db.select<{ total: number }[]>(
    "SELECT COUNT(*) as total FROM usuarios",
  );

  if (checkAdmin[0].total === 0) {
    await db.execute(
      `INSERT INTO usuarios (nome, login, senha, tipo, ativo) 
       VALUES ('Administrador', 'admin', 'admin', 'admin', 1)`,
    );
  }

  return db;
}
