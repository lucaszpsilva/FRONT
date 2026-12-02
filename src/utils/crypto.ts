export async function hashSenha(senha: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(senha);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verificarSenha(
  senhaDigitada: string,
  senhaArmazenada: string,
): Promise<boolean> {
  if (!senhaArmazenada || !senhaDigitada) return false;

  // Suporte transparente a senhas legadas em texto puro (migração automática)
  if (senhaArmazenada === senhaDigitada) {
    return true;
  }

  const hashDigitada = await hashSenha(senhaDigitada);
  return hashDigitada === senhaArmazenada;
}
