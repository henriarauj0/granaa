// Atalho pronto do iPhone ("Granaa Apple Pay"), distribuído por link do iCloud.
//
// O atalho já traz o endereço do Granaa e a chave pública; o app só passa a chave
// pessoal, pelo esquema shortcuts:// da Apple, e o atalho a guarda num arquivo do
// iCloud Drive. O endereço não vem pelo link de propósito: se viesse, um link
// forjado poderia desviar as compras de alguém para outro servidor.

/** Nome exato do atalho no iPhone; o link de conexão o chama por esse nome. */
export const SHORTCUT_NAME = "Granaa Apple Pay";

/** Prefixo que o atalho usa para reconhecer que a entrada é uma chave, e não uma compra. */
export const SHORTCUT_KEY_PREFIX = "granaa-chave:";

/** Link que abre o Atalhos e entrega a chave ao atalho do Granaa. */
export function shortcutConnectUrl(key: string): string {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("Chave do atalho inválida.");
  return (
    `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}` +
    `&input=text&text=${encodeURIComponent(SHORTCUT_KEY_PREFIX + key)}`
  );
}

/**
 * Link do iCloud para instalar o atalho, definido em NEXT_PUBLIC_APPLE_SHORTCUT_URL.
 * Só aceita endereços de atalho do iCloud; qualquer outra coisa é ignorada.
 */
export function shortcutInstallUrl(value: string | undefined = process.env.NEXT_PUBLIC_APPLE_SHORTCUT_URL): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname === "www.icloud.com" && url.pathname.startsWith("/shortcuts/")
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
