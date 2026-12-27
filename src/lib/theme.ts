// Tema do app: claro, escuro ou automático (segue o aparelho).
// Sem escolha, vale o escuro, que é a aparência principal do Granaa.
// A escolha fica no aparelho (localStorage). O <html> sempre recebe o tema
// concreto em data-theme ("light" ou "dark"); no automático, ele acompanha o
// aparelho. Assim as cores de cada tema ficam definidas uma vez só no CSS.

export type ThemeChoice = "auto" | "light" | "dark";

const THEME_KEY = "granaa-tema";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "auto" ? v : "dark";
  } catch {
    return "dark";
  }
}

function applyTheme(choice: ThemeChoice) {
  const resolved = choice === "auto" ? (matchMedia(DARK_QUERY).matches ? "dark" : "light") : choice;
  document.documentElement.setAttribute("data-theme", resolved);
  syncThemeColor();
}

/** A barra de status do celular acompanha o fundo definido no CSS. */
export function syncThemeColor() {
  const bg = getComputedStyle(document.documentElement).backgroundColor;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.content = bg;
  });
}

export function saveTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // sem armazenamento (aba anônima): vale só até fechar
  }
  applyTheme(choice);
}

/**
 * Roda no <head>, antes da primeira pintura, para a tela não piscar.
 * No automático, também segue a troca de tema do aparelho com o app aberto.
 */
export const THEME_BOOT_SCRIPT = `(function(){var m=matchMedia("${DARK_QUERY}");function a(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}document.documentElement.setAttribute("data-theme",t==="light"?t:t==="auto"&&!m.matches?"light":"dark")}a();m.addEventListener("change",a)})()`;
