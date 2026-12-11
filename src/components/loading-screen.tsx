"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LOADING_MEMES } from "@/lib/loading-memes";

// Tela de abertura: moedas caindo na pilha do logo, uma frase-meme sobre
// finanças que troca a cada 3,2 s e uma barra de carregamento.
// Quem pediu menos movimento no aparelho vê tudo parado e uma frase só.

const ROTATE_MS = 3200;
/** Na primeira abertura do app na sessão, a tela fica pelo menos este tempo, para dar para ler a frase. */
export const OPENING_MIN_MS = 1800;
const SESSION_KEY = "granaa-abertura-vista";

// Frase atual guardada fora do componente: a tela pode ser desmontada e montada
// de novo durante a abertura (login → dados) sem trocar de frase no meio.
let current: number | null = null;
const pickFirst = () => (current ??= Math.floor(Math.random() * LOADING_MEMES.length));
const noop = () => () => {};

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LoadingScreen() {
  // no servidor não há sorteio: evita HTML diferente do navegador
  const first = useSyncExternalStore(noop, pickFirst, () => null);
  const [index, setIndex] = useState<number | null>(null);
  const shown = index ?? first;

  useEffect(() => {
    if (reducedMotion()) return;
    const timer = setInterval(() => {
      current = ((current ?? 0) + 1) % LOADING_MEMES.length;
      setIndex(current);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, []);

  const meme = shown == null ? null : LOADING_MEMES[shown];

  return (
    <main className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-10 bg-bg px-8 text-center" role="status" aria-busy="true">
      <span className="sr-only">Carregando o Granaa…</span>

      <CoinStack />

      <div className="flex min-h-40 max-w-xs flex-col items-center justify-start" aria-hidden>
        {meme ? (
          <div key={shown} className="meme-in flex flex-col items-center gap-3">
            <span className="meme-pop text-5xl leading-none">{meme.emoji}</span>
            <p className="whitespace-pre-line text-lg leading-snug font-medium text-ink-2">{meme.text}</p>
          </div>
        ) : null}
      </div>

      <div className="h-1 w-32 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="loading-bar h-full w-2/5 rounded-full bg-brand" />
      </div>
    </main>
  );
}

/** Pilha de moedas do logo, com as três moedas caindo uma depois da outra. */
function CoinStack() {
  const coin = (y: number, delay: string) => (
    <g className="coin-drop" style={{ animationDelay: delay }}>
      <ellipse cx="32" cy={y} rx="16" ry="6" fill="#C6EF5E" />
      <rect x="16" y={y - 6} width="32" height="6" fill="#C6EF5E" />
      <ellipse cx="32" cy={y - 6} rx="16" ry="6" fill="#E3F8A8" />
    </g>
  );
  return (
    <svg viewBox="0 0 64 64" className="size-24 drop-shadow-lg" aria-hidden>
      <rect width="64" height="64" rx="18" fill="#0B6B45" />
      {coin(46, "0s")}
      {coin(38, "0.22s")}
      {coin(30, "0.44s")}
      <g className="coin-drop" style={{ animationDelay: "0.44s" }}>
        <path d="M26 24h12" stroke="#0B6B45" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * true enquanto a tela de abertura ainda deve ficar, mesmo com os dados prontos:
 * só na primeira abertura da sessão e só até OPENING_MIN_MS. Nas outras vezes
 * (recarregar, voltar ao app na mesma sessão) não segura nada.
 */
let openedAt: number | null = null;

export function useOpeningHold(): boolean {
  const [hold, setHold] = useState(true);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      seen = false;
    }
    openedAt ??= Date.now();
    const wait = seen ? 0 : Math.max(0, OPENING_MIN_MS - (Date.now() - openedAt));
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // sem armazenamento: a tela segura de novo na próxima abertura
      }
      setHold(false);
    }, wait);
    return () => clearTimeout(timer);
  }, []);
  return hold;
}
