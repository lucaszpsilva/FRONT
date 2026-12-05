import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  buscarUsuarioPorLogin,
  atualizarUsuario,
} from "../../services/usuarioService";
import { useSessao } from "../../contexts/SessaoContext";
import { toast, ToastContainer } from "../../components/Toast";
import { verificarSenha, hashSenha } from "../../utils/crypto";
import { sistemaLiberado, TrialInfo } from "../../services/trialService";

export const Login = () => {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [verificandoAcesso, setVerificandoAcesso] = useState(true);
  const [trialInfo, setTrialInfo] = useState<TrialInfo | null>(null);
  const navigate = useNavigate();
  const { fazerLogin } = useSessao();

  useEffect(() => {
    const verificarPermissaoUso = async () => {
      try {
        const status = await sistemaLiberado();
        if (!status.liberado) {
          // Bloqueado (trial expirado ou adulterado ou sem licença)
          toast(
            "erro",
            "Acesso bloqueado: Licença necessária para acessar o sistema.",
          );
          setTimeout(() => {
            navigate("/");
          }, 1500);
          return;
        }

        if (status.modo === "trial" && status.trialInfo) {
          setTrialInfo(status.trialInfo);
        }
      } catch (err) {
        console.error("Erro ao verificar liberação de acesso:", err);
      } finally {
        setVerificandoAcesso(false);
      }
    };

    verificarPermissaoUso();
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim() || !senha.trim()) {
      toast("info", "Preencha login e senha.");
      return;
    }

    setCarregando(true);
    try {
      // Re-valida liberação do sistema antes de autenticar
      const status = await sistemaLiberado();
      if (!status.liberado) {
        toast(
          "erro",
          "Período de testes expirado! Ative sua licença para continuar.",
        );
        navigate("/");
        return;
      }

      const usuario = await buscarUsuarioPorLogin(login.trim());

      if (!usuario) {
        toast("erro", "Usuário não encontrado.");
        return;
      }

      const senhaValida = await verificarSenha(senha, usuario.senha);
      if (!senhaValida) {
        toast("erro", "Senha incorreta.");
        return;
      }

      // Migração automática: se a senha armazenada for texto puro, converte para hash
      if (usuario.senha === senha) {
        try {
          const senhaHash = await hashSenha(senha);
          await atualizarUsuario({ ...usuario, senha: senhaHash });
          usuario.senha = senhaHash;
        } catch (e) {
          console.warn("Não foi possível atualizar o hash da senha:", e);
        }
      }

      // Login com sucesso
      fazerLogin(usuario);
      toast("sucesso", `Bem-vindo, ${usuario.nome}!`);
      navigate("/home"); // Vai para Home
    } catch (error) {
      console.error(error);
      toast("erro", "Erro ao tentar fazer login.");
    } finally {
      setCarregando(false);
    }
  };

  if (verificandoAcesso) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-slate-50">
        <span className="text-gray-400 font-medium">Validando terminal...</span>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-slate-50 p-4">
      <ToastContainer />
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-sm border border-gray-100">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-gray-800">FRONT PDV</h1>
          <p className="text-sm text-gray-400 mt-1">Acesse sua conta</p>
          {trialInfo && (
            <div className="mt-3 inline-block bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-1 rounded-full font-semibold">
              Período de Testes: {trialInfo.diasRestantes}{" "}
              {trialInfo.diasRestantes === 1
                ? "dia restante"
                : "dias restantes"}
            </div>
          )}
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600">Login</label>
            <input
              type="text"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              className="w-full h-10 px-3 border rounded-lg mt-1 outline-none focus:border-emerald-500 text-sm"
              placeholder="Ex: admin"
              autoFocus
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600">Senha</label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full h-10 px-3 border rounded-lg mt-1 outline-none focus:border-emerald-500 text-sm"
              placeholder="••••••"
            />
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="w-full h-10 mt-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-300 text-white font-bold rounded-lg transition cursor-pointer text-sm"
          >
            {carregando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
};
