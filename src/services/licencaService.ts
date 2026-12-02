import { getDatabase } from "./database";

export interface LicencaLocal {
  id?: number;
  chave: string;
  ativada_em: string;
}

export async function buscarLicencaAtiva(): Promise<LicencaLocal | null> {
  try {
    const db = await getDatabase();
    const rows = await db.select<LicencaLocal[]>(
      "SELECT id, chave, ativada_em FROM licenca ORDER BY id DESC LIMIT 1",
    );
    return rows.length > 0 ? rows[0] : null;
  } catch (error) {
    console.error("Erro ao verificar licença local no SQLite:", error);
    return null;
  }
}

export async function salvarLicencaLocal(chave: string): Promise<void> {
  const db = await getDatabase();
  // Limpa anteriores e grava a nova licença ativa
  await db.execute("DELETE FROM licenca");
  await db.execute(
    "INSERT INTO licenca (chave, ativada_em) VALUES ($1, datetime('now', 'localtime'))",
    [chave],
  );
}
