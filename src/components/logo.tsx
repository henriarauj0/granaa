import { useId, type CSSProperties } from "react";

// Símbolo do Granaa: três moedas empilhadas, com a fenda de um cofre na de cima.
// Os arquivos de ícone (public/icon-*.png, src/app/icon.png e apple-icon.png) são
// gerados a partir do mesmo desenho, guardado em docs/icone.svg.

const COINS = [46, 36.5, 27];

/** O símbolo, usado parado no logo e com as moedas caindo na tela de abertura (`dropping`). */
export function LogoMark({ className = "size-10", dropping = false }: { className?: string; dropping?: boolean }) {
  const id = useId();
  const url = (name: string) => `url(#${id}${name})`;
  return (
    <svg viewBox="0 0 64 64" className={`logo-mark ${className}`} aria-hidden>
      <defs>
        <linearGradient id={`${id}fundo`} x1="0" y1="0" x2=".7" y2="1">
          <stop offset="0" stopColor="#17674a" />
          <stop offset=".55" stopColor="#0a3323" />
          <stop offset="1" stopColor="#03110b" />
        </linearGradient>
        <radialGradient id={`${id}brilho`} cx="50%" cy="60%" r="52%">
          <stop offset="0" stopColor="#35c98d" stopOpacity=".5" />
          <stop offset="1" stopColor="#35c98d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}lado`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1f8f62" />
          <stop offset=".3" stopColor="#7fe8b8" />
          <stop offset=".62" stopColor="#34b57f" />
          <stop offset="1" stopColor="#0f5c3f" />
        </linearGradient>
        <linearGradient id={`${id}topo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4fff9" />
          <stop offset="1" stopColor="#7be3b3" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={url("fundo")} />
      <rect width="64" height="64" rx="18" fill={url("brilho")} />
      <rect x=".5" y=".5" width="63" height="63" rx="17.5" fill="none" stroke="#fff" strokeOpacity=".16" />
      {COINS.map((cy, i) => {
        const top = cy - 7;
        const drop: { className?: string; style?: CSSProperties } = dropping ? { className: "coin-drop", style: { animationDelay: `${i * 0.22}s` } } : {};
        return (
          <g key={cy} {...drop}>
            <path d={`M14 ${top}v7a18 6.4 0 0 0 36 0v-7z`} fill={url("lado")} />
            <path d={`M14 ${top}v7a18 6.4 0 0 0 36 0v-7`} fill="none" stroke="#04150e" strokeOpacity=".35" strokeWidth=".7" />
            <ellipse cx="32" cy={top} rx="18" ry="6.4" fill={url("topo")} />
            <ellipse cx="32" cy={top} rx="17.6" ry="6" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".7" />
            {i === COINS.length - 1 ? <path d={`M25.5 ${top}h13`} stroke="#0a3323" strokeWidth="2.6" strokeLinecap="round" /> : null}
          </g>
        );
      })}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="size-9" />
      <span className="text-2xl font-bold tracking-tight">granaa</span>
    </span>
  );
}
