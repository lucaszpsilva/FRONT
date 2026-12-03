import "dotenv/config";
import express from "express";
import cors from "cors";
import { neon } from "@neondatabase/serverless";

const app = express();
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json());

const sql = neon(process.env.DATABASE_URL);

// Garantir que a tabela de trials exista no PostgreSQL (Neon)
async function initTables() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS trial_maquinas (
        id SERIAL PRIMARY KEY,
        machine_id_hash VARCHAR(128) UNIQUE NOT NULL,
        iniciado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expira_em TIMESTAMP NOT NULL,
        ip_registro VARCHAR(64)
      )
    `;
  } catch (err) {
    console.warn("Aviso ao inicializar tabela de trials remota:", err.message);
  }
}
initTables();

// ─── Validação de Licença Paga ──────────────────────────────────────────
app.post("/api/validar-licenca", async (req, res) => {
  try {
    const { chave } = req.body;
    console.log("Chave recebida do react:", chave);

    if (!chave) {
      return res
        .status(400)
        .json({ valida: false, mensagem: "Chave não enviada!" });
    }
    const resultado =
      await sql`SELECT chave, expira_em FROM licencas WHERE chave = ${chave} AND ativa = true AND expira_em > now()`;
    if (resultado.length > 0) {
      res.json({
        valida: true,
        mensagem: "Licença Válida!",
        expira_em: resultado[0].expira_em,
      });
    } else {
      res
        .status(401)
        .json({ valida: false, mensagem: "Chave inválida ou inativa!" });
    }
  } catch (erro) {
    console.error(erro);
    res
      .status(500)
      .json({ valida: false, mensagem: "Erro interno do servidor." });
  }
});

// ─── Registro e Verificação de Período de Testes (Trial de 7 dias) ──────
app.post("/api/registrar-trial", async (req, res) => {
  try {
    const { machine_id_hash } = req.body;
    if (!machine_id_hash) {
      return res;
      {
      }
      res
        .status(400)
        .json({ sucesso: false, mensagem: "Machine ID não informado" });
    }

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";

    // Verifica se máquina já utilizou
    const existente = await sql`
      SELECT id, iniciado_em, expira_em FROM trial_maquinas WHERE machine_id_hash = ${machine_id_hash}
    `;

    if (existente.length > 0) {
      return res.status(403).json({
        sucesso: false,
        mensagem: "Este computador já utilizou o período de testes gratuito.",
        trial: existente[0],
      });
    }

    // Registra 7 dias a partir de agora
    const agora = new Date();
    const expiraEm = new Date(agora);
    expiraEm.setDate(expiraEm.getDate() + 7);

    await sql`
      INSERT INTO trial_maquinas (machine_id_hash, iniciado_em, expira_em, ip_registro)
      VALUES (${machine_id_hash}, ${agora.toISOString()}, ${expiraEm.toISOString()}, ${String(ip)})
    `;

    res.json({
      sucesso: true,
      mensagem: "Período de testes de 7 dias registrado com sucesso!",
      expira_em: expiraEm.toISOString(),
    });
  } catch (erro) {
    console.error("Erro ao registrar trial:", erro);
    res
      .status(500)
      .json({ sucesso: false, mensagem: "Erro interno ao registrar trial." });
  }
});

app.post("/api/verificar-trial", async (req, res) => {
  try {
    const { machine_id_hash } = req.body;
    if (!machine_id_hash) {
      return res
        .status(400)
        .json({ liberado: false, mensagem: "Machine ID não informado" });
    }

    const resultado = await sql`
      SELECT id, iniciado_em, expira_em, (expira_em > CURRENT_TIMESTAMP) as valido
      FROM trial_maquinas 
      WHERE machine_id_hash = ${machine_id_hash}
    `;

    if (resultado.length === 0) {
      // Nunca usou trial nesta máquina
      return res.json({ liberado: true, nunca_utilizou: true });
    }

    const registro = resultado[0];
    if (registro.valido) {
      return res.json({
        liberado: true,
        expirado: false,
        expira_em: registro.expira_em,
      });
    } else {
      return res.json({
        liberado: false,
        expirado: true,
        mensagem: "Período de testes de 7 dias encerrado.",
      });
    }
  } catch (erro) {
    console.error("Erro ao verificar trial:", erro);
    res
      .status(500)
      .json({ liberado: false, mensagem: "Erro interno ao verificar trial." });
  }
});

export default app;

// app.listen(3000, () => {
//   console.log("API rodando em http://localhost:3000");
// });
