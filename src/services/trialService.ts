import { getDatabase } from "./database";
import { getMachineId } from "../utils/machineId";

export interface TrialInfo {
  ativo: boolean;
  diasRestantes: number;
  expirado: boolean;
  machineId: string;
  iniciadoEm: string;
  expiraEm: string;
}

export interface TrialRegistro {
  id?: number;
  machine_id_hash: string;
  iniciado_em: string;
  expira_em: string;
  ultimo_uso: string;
  assinatura_hmac: string;
}

const HMAC_SECRET_B64 = "RnJvbnRQRFYtVHJpYWwtU2VjcmV0LUtleS0yMDI0LVRSZXM=";

function getHmacSecret(): string {
  return atob(HMAC_SECRET_B64);
}

//   Gera HMAC-SHA256 do payload usando Web Crypto API.

export async function gerarHMAC(payload: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(getHmacSecret());
  const msgData = encoder.encode(payload);

  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", key, msgData);
  const hashArray = Array.from(new Uint8Array(signature));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Verifica se o HMAC de um payload corresponde à assinatura fornecida.

export async function verificarHMAC(
  payload: string,
  assinatura: string,
): Promise<boolean> {
  const esperado = await gerarHMAC(payload);
  return esperado === assinatura;
}

// * Monta o payload que será assinado/verificado.
//  * Inclui todos os campos imutáveis do trial.

function montarPayloadAssinatura(
  machineId: string,
  iniciadoEm: string,
  expiraEm: string,
): string {
  return `${machineId}|${iniciadoEm}|${expiraEm}`;
}

// FUNÇÕES PRINCIPAIS
const TRIAL_DIAS = 7;

// INICIA O PERIODO DE TESTES DA MAQUINA

export async function iniciarTrial(
  machineIdOverride?: string,
): Promise<TrialInfo> {
  const db = await getDatabase();
  const machineId = machineIdOverride || (await getMachineId());

  // Verifica se já existe trial para esta máquina
  const existente = await db.select<TrialRegistro[]>(
    "SELECT * FROM trial_registro WHERE machine_id_hash = $1",
    [machineId],
  );

  if (existente && existente.length > 0) {
    throw new Error("TRIAL_JA_UTILIZADO");
  }

  const agora = new Date();
  const expiraEm = new Date(agora);
  expiraEm.setDate(expiraEm.getDate() + TRIAL_DIAS);

  const iniciadoEmStr = agora.toISOString();
  const expiraEmStr = expiraEm.toISOString();
  const ultimoUsoStr = agora.toISOString();

  // Gera assinatura HMAC do registro
  const payload = montarPayloadAssinatura(
    machineId,
    iniciadoEmStr,
    expiraEmStr,
  );
  const assinatura = await gerarHMAC(payload);

  await db.execute(
    `INSERT INTO trial_registro (machine_id_hash, iniciado_em, expira_em, ultimo_uso, assinatura_hmac)
     VALUES ($1, $2, $3, $4, $5)`,
    [machineId, iniciadoEmStr, expiraEmStr, ultimoUsoStr, assinatura],
  );

  return {
    ativo: true,
    diasRestantes: TRIAL_DIAS,
    expirado: false,
    machineId,
    iniciadoEm: iniciadoEmStr,
    expiraEm: expiraEmStr,
  };
}

// * Verifica o estado do trial nesta máquina.
//  * Retorna null se não existe trial, ou TrialInfo com o estado atual.
//  * Validações:
//  * 1. Verifica assinatura HMAC (detecta adulteração do SQLite)
//  * 2. Verifica se o trial expirou
//  * 3. Verifica retrocesso de relógio (ultimo_uso > agora)
//  * 4. Atualiza ultimo_uso para o timestamp atual

export async function verificarTrial(
  machineIdOverride?: string,
): Promise<TrialInfo | null> {
  const db = await getDatabase();
  const machineId = machineIdOverride || (await getMachineId());

  const registros = await db.select<TrialRegistro[]>(
    "SELECT * FROM trial_registro WHERE machine_id_hash = $1",
    [machineId],
  );

  if (!registros || registros.length === 0) {
    return null;
  }

  const registro = registros[0];

  // 1. Verificar assinatura HMAC — detecta adulteração manual no SQLite
  const payload = montarPayloadAssinatura(
    registro.machine_id_hash,
    registro.iniciado_em,
    registro.expira_em,
  );
  const hmacValido = await verificarHMAC(payload, registro.assinatura_hmac);

  if (!hmacValido) {
    // Registro adulterado — trata como expirado (bloqueado)
    return {
      ativo: false,
      diasRestantes: 0,
      expirado: true,
      machineId,
      iniciadoEm: registro.iniciado_em,
      expiraEm: registro.expira_em,
    };
  }

  const agora = new Date();
  const expiraEm = new Date(registro.expira_em);
  const ultimoUso = new Date(registro.ultimo_uso);

  // 2. Verificar retrocesso de relógio
  // Tolerância de 2 horas para ajustes de horário de verão / timezone.
  const toleranciaMs = 2 * 60 * 60 * 1000;
  if (agora.getTime() < ultimoUso.getTime() - toleranciaMs) {
    return {
      ativo: false,
      diasRestantes: 0,
      expirado: true,
      machineId,
      iniciadoEm: registro.iniciado_em,
      expiraEm: registro.expira_em,
    };
  }

  // 3. Verificar expiração
  const expirado = agora >= expiraEm;
  const diasRestantes = expirado
    ? 0
    : Math.ceil((expiraEm.getTime() - agora.getTime()) / (1000 * 60 * 60 * 24));

  // 4. Atualizar último uso (tracking)
  if (!expirado) {
    await db.execute(
      "UPDATE trial_registro SET ultimo_uso = $1 WHERE machine_id_hash = $2",
      [agora.toISOString(), machineId],
    );
  }

  return {
    ativo: !expirado,
    diasRestantes,
    expirado,
    machineId,
    iniciadoEm: registro.iniciado_em,
    expiraEm: registro.expira_em,
  };
}

/**
 * Verifica se o trial está expirado (atalho).
 */
export async function isTrialExpirado(
  machineIdOverride?: string,
): Promise<boolean> {
  const info = await verificarTrial(machineIdOverride);
  if (!info) return false; // Sem trial, não está expirado (nunca iniciou)
  return info.expirado;
}

/**
 * Verifica se já existe um trial (usado ou não) para esta máquina.
 */
export async function trialJaUtilizado(
  machineIdOverride?: string,
): Promise<boolean> {
  const db = await getDatabase();
  const machineId = machineIdOverride || (await getMachineId());

  const registros = await db.select<{ total: number }[]>(
    "SELECT COUNT(*) as total FROM trial_registro WHERE machine_id_hash = $1",
    [machineId],
  );

  return registros && registros.length > 0 && registros[0].total > 0;
}

/**
 * Verifica se o sistema está liberado para uso:
 * - Tem licença paga ativa, OU
 * - Tem trial ativo (não expirado e válido)
 */
export async function sistemaLiberado(machineIdOverride?: string): Promise<{
  liberado: boolean;
  modo: "licenca" | "trial" | "bloqueado" | "novo";
  trialInfo?: TrialInfo | null;
}> {
  const { buscarLicencaAtiva } = await import("./licencaService");

  // 1. Verifica licença paga
  const licenca = await buscarLicencaAtiva();
  if (licenca && licenca.chave) {
    return { liberado: true, modo: "licenca" };
  }

  // 2. Verifica trial
  const trial = await verificarTrial(machineIdOverride);

  if (!trial) {
    // Verifica se já usou o trial (deletou o banco e reinstalou)
    const jaUsou = await trialJaUtilizado(machineIdOverride);
    if (jaUsou) {
      return { liberado: false, modo: "bloqueado", trialInfo: null };
    }
    return { liberado: false, modo: "novo", trialInfo: null };
  }

  if (trial.ativo) {
    return { liberado: true, modo: "trial", trialInfo: trial };
  }

  return { liberado: false, modo: "bloqueado", trialInfo: trial };
}
