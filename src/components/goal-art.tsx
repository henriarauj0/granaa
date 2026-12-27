// Ilustrações das sugestões de meta. Desenho próprio em SVG: objeto em vidro
// escuro com contorno claro, sobre um anel. Só usa cores do tema escuro, porque
// o cartão em que aparece é escuro nos dois temas.

export type GoalArtKind = "reserva" | "casa" | "viagem" | "carro" | "estudos" | "liberdade" | "outra";

const EDGE = "#b9f5d8";
const line = { stroke: EDGE, strokeWidth: 1.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function GoalArt({ kind, className = "h-52 w-full" }: { kind: GoalArtKind; className?: string }) {
  const id = (name: string) => `${kind}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  return (
    <svg viewBox="0 0 240 200" className={className} aria-hidden>
      <defs>
        <linearGradient id={id("face")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7a6d" />
          <stop offset="1" stopColor="#1c4a36" />
        </linearGradient>
        <linearGradient id={id("side")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f3a2e" />
          <stop offset="1" stopColor="#0a1f16" />
        </linearGradient>
        <linearGradient id={id("top")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fb3a2" />
          <stop offset="1" stopColor="#2b5a45" />
        </linearGradient>
        <linearGradient id={id("glow")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3fff2" />
          <stop offset="1" stopColor="#3fcf94" />
        </linearGradient>
        <linearGradient id={id("coin")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e7bd" />
          <stop offset="1" stopColor="#a98638" />
        </linearGradient>
        <radialGradient id={id("halo")}>
          <stop offset="0" stopColor="#35c98d" stopOpacity="0.42" />
          <stop offset="1" stopColor="#35c98d" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="120" cy="120" rx="112" ry="82" fill={url("halo")} />
      {/* anel de vidro em que o objeto flutua */}
      <ellipse cx="120" cy="174" rx="66" ry="17" fill="#0c2a1e" stroke={url("glow")} strokeWidth="1.2" />
      <path d="M54 166 v8 a66 17 0 0 0 132 0 v-8" fill="#3fcf94" fillOpacity="0.16" />
      <ellipse cx="120" cy="166" rx="66" ry="17" fill="#8ff0c4" fillOpacity="0.24" stroke={url("glow")} strokeWidth="1.4" />
      <ellipse cx="120" cy="166" rx="42" ry="9.5" fill="#06180f" stroke={url("glow")} strokeWidth="1" />

      {kind === "casa" ? <House url={url} /> : null}
      {kind === "liberdade" ? <Freedom url={url} /> : null}
      {kind === "reserva" ? <Shield url={url} /> : null}
      {kind === "viagem" ? <Suitcase url={url} /> : null}
      {kind === "carro" ? <Car url={url} /> : null}
      {kind === "estudos" ? <Cap url={url} /> : null}
      {kind === "outra" ? <Star url={url} /> : null}
    </svg>
  );
}

type Part = { url: (name: string) => string };

function Coin({ x, y, r = 9, url, tilt = 0.8 }: Part & { x: number; y: number; r?: number; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-18)`}>
      <ellipse cx="2.2" cy="1.6" rx={r * tilt} ry={r} fill="#6f5722" />
      <ellipse rx={r * tilt} ry={r} fill={url("coin")} />
      <ellipse rx={r * tilt * 0.62} ry={r * 0.62} fill="none" stroke="#8a6c2b" strokeWidth="1" />
    </g>
  );
}

function House({ url }: Part) {
  return (
    <g>
      <path d="M78 78 L122 100 V156 L78 134 Z" fill={url("face")} {...line} />
      <path d="M122 100 L166 78 V134 L122 156 Z" fill={url("side")} {...line} />
      {/* empena e telhado */}
      <path d="M78 78 L100 40 L122 100 Z" fill={url("face")} {...line} />
      <path d="M100 40 L146 22 L176 78 L125 104 Z" fill={url("top")} {...line} />
      <path d="M100 40 L70 82 L76 85 L101 50 L123 106 L127 103 Z" fill="#0f2c20" {...line} />
      <path d="M142 36 v-20 l9 -4 l8 4 v30 l-8 6 z" fill={url("side")} {...line} />
      <path d="M91 116 l14 7 v24 l-14 -7 z" fill="#06180f" {...line} />
      <path d="M136 106 l16 -8 v16 l-16 8 z" fill={url("glow")} fillOpacity="0.85" />
      <path d="M144 102 v16 M136 114 l16 -8" stroke="#0f3a28" strokeWidth="1.4" />
      <circle cx="102" cy="136" r="1.4" fill={EDGE} />
    </g>
  );
}

function Freedom({ url }: Part) {
  const bars = [20, 28, 37, 47, 60];
  return (
    <g>
      <circle cx="122" cy="87" r="58" fill="none" stroke="#04100a" strokeWidth="15" />
      <circle cx="120" cy="84" r="58" fill="#071a11" fillOpacity="0.7" stroke={url("side")} strokeWidth="13" />
      <circle cx="120" cy="84" r="64.5" fill="none" stroke={EDGE} strokeOpacity="0.35" />
      <circle cx="120" cy="84" r="51.5" fill="none" stroke={EDGE} strokeOpacity="0.35" />
      <path d="M178 84 A58 58 0 0 1 126 141.7" fill="none" stroke={url("glow")} strokeWidth="10" strokeLinecap="round" />
      {bars.map((h, i) => (
        <rect key={h} x={87 + i * 13.5} y={114 - h * 0.78} width="9" height={h * 0.78} rx="4" fill={url("top")} stroke={EDGE} strokeWidth="0.9" />
      ))}
      <path d="M86 92 C104 84 122 74 143 51" fill="none" stroke={EDGE} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M150 43 l-3.5 16 l-12 -11 z" fill={EDGE} />
      <Coin url={url} x={194} y={30} r={11} />
      <Coin url={url} x={38} y={118} r={9} />
      <Coin url={url} x={206} y={128} r={10} tilt={0.6} />
      <Coin url={url} x={50} y={36} r={7} tilt={0.55} />
    </g>
  );
}

function Shield({ url }: Part) {
  return (
    <g>
      <path d="M126 22 L178 40 V88 C178 122 156 142 126 154 Z" fill={url("side")} {...line} />
      <path d="M118 18 L170 36 V84 C170 118 148 138 118 150 C88 138 66 118 66 84 V36 Z" fill={url("face")} {...line} />
      <path d="M118 30 L159 44 V84 C159 111 142 127 118 137 C94 127 77 111 77 84 V44 Z" fill="#071a11" fillOpacity="0.55" stroke={EDGE} strokeOpacity="0.4" />
      <path d="M118 30 V137 C94 127 77 111 77 84 V44 Z" fill="#8ff0c4" fillOpacity="0.1" />
      <path d="M97 84 L112 99 L141 67" fill="none" stroke={url("glow")} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <Coin url={url} x={196} y={52} r={10} />
      <Coin url={url} x={44} y={108} r={9} tilt={0.6} />
    </g>
  );
}

function Suitcase({ url }: Part) {
  return (
    <g>
      <path d="M100 52 V26 a6 6 0 0 1 6 -6 h28 a6 6 0 0 1 6 6 V52" fill="none" stroke="#0a1f16" strokeWidth="9" />
      <path d="M100 52 V26 a6 6 0 0 1 6 -6 h28 a6 6 0 0 1 6 6 V52" fill="none" stroke={EDGE} strokeWidth="3" />
      <path d="M162 56 l16 -8 v86 l-16 10 z" fill={url("side")} {...line} />
      <path d="M78 56 l16 -8 h84 l-16 8 z" fill={url("top")} {...line} />
      <rect x="74" y="54" width="90" height="94" rx="13" fill={url("face")} {...line} />
      {[94, 110, 128, 144].map((x) => (
        <path key={x} d={`M${x} 64 V138`} stroke={EDGE} strokeOpacity="0.4" strokeWidth="2.4" strokeLinecap="round" />
      ))}
      <rect x="82" y="148" width="14" height="9" rx="3" fill="#0a1f16" {...line} />
      <rect x="142" y="148" width="14" height="9" rx="3" fill="#0a1f16" {...line} />
      <rect x="104" y="92" width="30" height="20" rx="6" fill={url("glow")} />
      <path d="M112 102 h14" stroke="#0f3a28" strokeWidth="2.6" strokeLinecap="round" />
      {/* avião de papel e rastro */}
      <path d="M176 26 L216 8 L202 44 L192 32 Z" fill={url("glow")} />
      <path d="M192 32 L216 8 L188 42 Z" fill="#1c4a36" />
      <path d="M34 78 C70 20 120 2 168 28" fill="none" stroke={EDGE} strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="2 6" strokeLinecap="round" />
    </g>
  );
}

function Car({ url }: Part) {
  return (
    <g>
      <path d="M70 88 L92 52 Q96 46 104 46 H146 Q154 46 160 52 L186 88 Z" fill={url("top")} {...line} />
      <path d="M84 86 L99 59 Q101 56 105 56 H120 V86 Z" fill="#06180f" {...line} />
      <path d="M127 56 H144 Q149 56 152 60 L171 86 H127 Z" fill="#06180f" {...line} />
      <path d="M90 84 L103 60 H110 L97 84 Z" fill="#8ff0c4" fillOpacity="0.3" />
      <path d="M36 110 Q36 92 56 89 L70 86 H186 Q210 90 213 112 V126 Q213 134 204 134 H46 Q36 134 36 126 Z" fill={url("face")} {...line} />
      <path d="M38 116 H212" stroke={EDGE} strokeOpacity="0.35" />
      <path d="M36 106 h14 a5 5 0 0 1 0 10 h-14 z" fill={url("glow")} />
      <path d="M213 104 h-10 a5 5 0 0 0 0 10 h10 z" fill="#d98f86" />
      <path d="M130 98 h12" stroke={EDGE} strokeWidth="2.4" strokeLinecap="round" />
      {[76, 174].map((x) => (
        <g key={x}>
          <circle cx={x} cy="134" r="19" fill="#050f0a" {...line} />
          <circle cx={x} cy="134" r="10" fill={url("top")} stroke={EDGE} strokeOpacity="0.6" />
          <circle cx={x} cy="134" r="3" fill="#06180f" />
        </g>
      ))}
    </g>
  );
}

function Cap({ url }: Part) {
  return (
    <g>
      {/* livros */}
      <path d="M70 128 L120 148 L176 126 V142 L120 164 L70 144 Z" fill={url("side")} {...line} />
      <path d="M70 128 L124 108 L176 126 L120 148 Z" fill={url("top")} {...line} />
      <path d="M74 133 L120 152 V159 L74 140 Z" fill="#d9f7e8" fillOpacity="0.75" />
      {/* capelo */}
      <path d="M84 70 V100 Q120 122 156 100 V70 Z" fill={url("face")} {...line} />
      <path d="M44 64 L120 94 V101 L44 71 Z" fill="#0a1f16" {...line} />
      <path d="M196 64 L120 94 V101 L196 71 Z" fill="#06140d" {...line} />
      <path d="M120 34 L196 64 L120 94 L44 64 Z" fill={url("top")} {...line} />
      <path d="M120 64 L176 76 V106" fill="none" stroke={url("coin")} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M171 106 h10 l3 20 h-16 z" fill={url("coin")} />
      <ellipse cx="120" cy="64" rx="6" ry="3" fill={url("coin")} />
    </g>
  );
}

function Star({ url }: Part) {
  return (
    <g>
      <path d="M126 24 L142 68 L188 70 L152 98 L166 142 L126 116 L88 144 L100 98 L64 72 L110 68 Z" fill="#0a1f16" {...line} />
      <path d="M120 18 L136 62 L182 64 L146 92 L160 136 L120 110 L82 138 L94 92 L58 66 L104 62 Z" fill={url("face")} {...line} />
      <path d="M120 18 L120 110 L82 138 L94 92 L58 66 L104 62 Z" fill="#8ff0c4" fillOpacity="0.14" />
      <path d="M120 60 V96 M102 78 H138" stroke={url("glow")} strokeWidth="8" strokeLinecap="round" />
      <Coin url={url} x={200} y={38} r={9} />
      <Coin url={url} x={42} y={112} r={8} tilt={0.6} />
    </g>
  );
}
