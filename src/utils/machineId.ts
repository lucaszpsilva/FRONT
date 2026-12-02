import { hashSenha } from "./crypto";

// ─── Fallback: UUID persistido no localStorage ────────────────────────────

function gerarUuidFallback(): string {
  const STORAGE_KEY = "@frontpdv:machine_uuid_fallback";

  // Ambiente de teste sem localStorage
  if (typeof localStorage === "undefined") {
    return "test-fallback-uuid";
  }

  const existente = localStorage.getItem(STORAGE_KEY);
  if (existente) return existente;

  const uuid = crypto.randomUUID();
  localStorage.setItem(STORAGE_KEY, uuid);
  return uuid;
}

// ─── Função principal ─────────────────────────────────────────────────────

export async function getMachineId(): Promise<string> {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const fingerprint: string = await invoke("get_machine_fingerprint");

    // O Rust já retorna o SHA-256 — só valida que parece um hash válido
    if (fingerprint && fingerprint.length === 64) {
      return fingerprint;
    }
  } catch {
    // Falha no Tauri invoke — segue para fallback
  }

  // Fallback: UUID persistido
  const fallback = `FPDV_FB|${gerarUuidFallback()}`;
  return await hashSenha(fallback);
}

/**
 * Versão pura que gera o machine ID a partir de componentes fornecidos.
 * Usada nos testes para simular fingerprinting sem dependência do Tauri.
 */
export async function getMachineIdFromComponents(
  serial: string,
  cpu: string,
  disco: string,
): Promise<string> {
  const fingerprint = `FPDV|${serial}|${cpu}|${disco}`;
  return await hashSenha(fingerprint);
}
