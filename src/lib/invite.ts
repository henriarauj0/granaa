// Link de convite para compartilhar as finanças. O código vai no fragmento (#),
// que o navegador não envia ao servidor nem a outros sites.

export const PENDING_INVITE_KEY = "granaa-convite";

export function inviteLink(origin: string, code: string): string {
  return `${origin}/convite#c=${code}`;
}

/** Lê o código do fragmento (#c=...); aceita só o formato que o banco gera. */
export function inviteCodeFromHash(hash: string): string | null {
  const code = new URLSearchParams(hash.replace(/^#/, "")).get("c");
  return code && /^[0-9a-f]{64}$/.test(code) ? code : null;
}

export function readPendingInvite(): string | null {
  try {
    const code = localStorage.getItem(PENDING_INVITE_KEY);
    return code && /^[0-9a-f]{64}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

export function setPendingInvite(code: string | null) {
  try {
    if (code) localStorage.setItem(PENDING_INVITE_KEY, code);
    else localStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // sem armazenamento local: o convite precisa ser aberto de novo depois de entrar
  }
}
