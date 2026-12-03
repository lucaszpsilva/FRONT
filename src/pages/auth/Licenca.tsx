import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "../../components/Toast";
import { useState, useEffect } from "react";
import {
  buscarLicencaAtiva,
  salvarLicencaLocal,
} from "../../services/licencaService";
import {
  iniciarTrial,
  verificarTrial,
  trialJaUtilizado,
  TrialInfo,
} from "../../services/trialService";

export const Licenca = () => {
  const navigate = useNavigate();
  const [licenca, setLicenca] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [ativandoTrial, setAtivandoTrial] = useState(false);
  const [verificandoLocal, setVerificandoLocal] = useState(true);
  const [trialInfo, setTrialInfo] = useState<TrialInfo | null>(null);
  const [jaUsouTrial, setJaUsouTrial] = useState(false);

  useEffect(() => {
    const checarStatusTerminal = async () => {
      try {
        // 1. Licença paga ativa
        const licencaSalva = await buscarLicencaAtiva();
        if (licencaSalva && licencaSalva.chave) {
          navigate("/login");
          return;
        }

        // 2. Estado do Trial
        const trial = await verificarTrial();
        if (trial) {
          setTrialInfo(trial);
          if (trial.ativo && !trial.expirado) {
            // Período de testes válido ainda ativo: avança para login
            navigate("/login");
            return;
          }
        }

        // 3. Checar se já usou o trial anteriormente
        const usou = await trialJaUtilizado();
        setJaUsouTrial(usou);
      } catch (error) {
        console.warn(
          "Não foi possível verificar status de ativação/trial:",
          error,
        );
      } finally {
        setVerificandoLocal(false);
      }
    };

    checarStatusTerminal();
  }, [navigate]);

  const handleIniciarTrial = async () => {
    setAtivandoTrial(true);
    try {
      try {
        await fetch(`${import.meta.env.VITE_API_URL}/api/registrar-trial`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
      } catch {
        // Modo offline permitido para iniciar trial
      }

      const trial = await iniciarTrial();
      setTrialInfo(trial);
      toast("sucesso", "Período de testes de 7 dias ativado com sucesso!");
      setTimeout(() => {
        navigate("/login");
      }, 1000);
    } catch (erro: any) {
      console.error(erro);
      if (erro.message === "TRIAL_JA_UTILIZADO") {
        toast(
          "erro",
          "Este computador já utilizou o período de testes gratuito!",
        );
        setJaUsouTrial(true);
      } else {
        toast("erro", "Erro ao ativar período de testes.");
      }
    } finally {
      setAtivandoTrial(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenca.trim()) return;

    setCarregando(true);
    try {
      const resposta = await fetch(
        `${import.meta.env.VITE_API_URL}/api/validar-licenca`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ chave: licenca.trim() }),
        },
      );
      const dados = await resposta.json();

      if (resposta.ok && dados.valida) {
        await salvarLicencaLocal(licenca.trim());
        toast("sucesso", "Licença Validada e Ativada com Sucesso!");
        navigate("/login");
      } else {
        toast("erro", dados.mensagem || "Licença inválida ou inativa!");
      }
    } catch (erro) {
      console.error(erro);
      toast("erro", "Servidor de licença indisponível.");
    } finally {
      setCarregando(false);
    }
  };

  if (verificandoLocal) {
    return (
      <div className="w-screen h-screen bg-slate-50 flex items-center justify-center">
        <span className="text-gray-400 font-medium">
          Verificando terminal...
        </span>
      </div>
    );
  }

  const isExpirado = trialInfo?.expirado || (jaUsouTrial && !trialInfo?.ativo);

  return (
    <div className="w-screen h-screen bg-slate-50 flex items-center justify-center p-4">
      <ToastContainer />
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-100">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-gray-800">FRONT</h1>
          <p className="text-xs uppercase tracking-widest text-emerald-600 font-semibold mt-1">
            Sistema Comercial para Lojas & Mercados
          </p>
        </div>

        {isExpirado ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-amber-900 text-sm">
            <div className="flex items-center gap-2 font-bold mb-1 text-amber-800">
              <span className="text-lg">⚠️</span>
              Período de Testes Expirado
            </div>
            <p className="text-xs leading-relaxed text-amber-700">
              O período de 7 dias gratuitos deste computador foi finalizado.
              <br />
              <strong>
                Seus dados e vendas foram preservados com segurança.
              </strong>{" "}
              Para continuar utilizando o sistema, insira sua chave de licença
              oficial.
            </p>
          </div>
        ) : (
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-6 text-blue-900 text-xs">
            Experimente o Front por <strong>7 dias grátis</strong> por
            computador com todos os módulos liberados (caixa, relatórios,
            NFC-e).
          </div>
        )}

        <form onSubmit={handleSubmit} className="mb-4">
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
            Chave de Licença Definitiva
          </label>
          <input
            type="text"
            value={licenca}
            onChange={(e) => setLicenca(e.target.value)}
            className="w-full h-11 border border-gray-300 rounded-lg px-3 mb-3 outline-none focus:border-emerald-500 font-mono text-center tracking-wider text-sm"
            placeholder="XXXX-XXXX-XXXX-XXXX"
            required
            autoFocus={isExpirado}
          />

          <button
            type="submit"
            disabled={carregando}
            className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors disabled:bg-gray-400 cursor-pointer shadow-sm text-sm"
          >
            {carregando ? "Validando Chave..." : "Ativar Licença"}
          </button>
        </form>

        {!isExpirado && (
          <div className="mt-4 pt-4 border-t border-gray-100 text-center">
            <span className="text-xs text-gray-400 font-medium block mb-3">
              OU
            </span>
            <button
              type="button"
              onClick={handleIniciarTrial}
              disabled={ativandoTrial}
              className="w-full h-11 border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold rounded-lg transition-colors cursor-pointer text-sm shadow-xs"
            >
              {ativandoTrial
                ? "Ativando Testes..."
                : "Iniciar Teste Grátis (7 Dias)"}
            </button>
            <p className="text-[11px] text-gray-400 mt-2">
              Válido para 1 ativação por computador. Sem cartão de crédito.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
