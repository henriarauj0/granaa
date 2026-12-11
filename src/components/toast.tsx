"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

// Aviso curto no pé da tela ("Lançamento salvo"). Qualquer parte do app chama
// toast("..."); o <Toaster /> no AppShell mostra por alguns segundos e anuncia
// para leitores de tela (role="status").

const EVENT = "granaa:toast";
const PENDING = "granaa-aviso";

/**
 * O aviso também fica guardado por alguns segundos: se a próxima tela abrir com
 * uma página nova (voltar a uma página aberta por endereço), ela mostra o aviso
 * no lugar da que o perdeu.
 */
export function toast(message: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING, JSON.stringify({ text: message, at: Date.now() }));
  } catch {
    // sem armazenamento: o aviso só aparece se a tela não for recarregada
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

function clearPending() {
  try {
    sessionStorage.removeItem(PENDING);
  } catch {
    // nada a limpar
  }
}

/** Aviso guardado há menos de 5 segundos, sem apagá-lo: some quando o aviso sai da tela. */
function readPending(): string | null {
  try {
    const raw = sessionStorage.getItem(PENDING);
    if (!raw) return null;
    const { text, at } = JSON.parse(raw) as { text: string; at: number };
    return Date.now() - at < 5000 ? text : null;
  } catch {
    return null;
  }
}

export function Toaster() {
  const [message, setMessage] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      if (!text) return;
      setMessage({ id: Date.now(), text });
      clearTimeout(timer);
      timer = setTimeout(() => {
        setMessage(null);
        clearPending();
      }, 2600);
    };
    const onToast = (e: Event) => show(String((e as CustomEvent).detail ?? ""));
    window.addEventListener(EVENT, onToast);
    // aviso que a página anterior estava mostrando quando foi trocada por uma nova (recarga completa)
    const pending = readPending();
    if (pending) show(pending);
    return () => {
      window.removeEventListener(EVENT, onToast);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
      {message ? (
        <p key={message.id} className="toast-in flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-bg shadow-lg">
          <Check className="size-4 shrink-0" aria-hidden /> {message.text}
        </p>
      ) : null}
    </div>
  );
}
