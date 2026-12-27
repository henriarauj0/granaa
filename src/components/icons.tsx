"use client";

import {
  Apple,
  Baby,
  Banknote,
  Beer,
  Bike,
  Bitcoin,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Car,
  CircleDashed,
  Coffee,
  Coins,
  CreditCard,
  Droplets,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HandHeart,
  Hammer,
  HeartPulse,
  House,
  KeyRound,
  Landmark,
  Laptop,
  Lightbulb,
  MapPin,
  Music,
  Palmtree,
  PartyPopper,
  PawPrint,
  Percent,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Receipt,
  Repeat,
  Scissors,
  Shield,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Star,
  Stethoscope,
  Target,
  Ticket,
  TrainFront,
  TrendingUp,
  Trophy,
  Tv,
  Umbrella,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Wine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { createElement, useState, type ReactNode } from "react";
import { BRAND_GROUPS, brandByIcon, brandFor, brandIcon, type Brand } from "@/lib/brands";
import { normalizeDescription } from "@/lib/import/categorize";

/**
 * Galeria de ícones. A chave é o que fica gravado no banco, então uma chave
 * nunca deve mudar de nome; para trocar o desenho, troque só o componente.
 */
export const ICON_GROUPS: Array<{ label: string; icons: Record<string, LucideIcon> }> = [
  {
    label: "Casa",
    icons: { casa: House, luz: Lightbulb, agua: Droplets, internet: Wifi, moveis: Sofa, reforma: Hammer, manutencao: Wrench, aluguel: KeyRound },
  },
  {
    label: "Comida",
    icons: { refeicao: Utensils, mercado: ShoppingCart, cafe: Coffee, lanche: Pizza, bar: Beer, vinho: Wine, feira: Apple },
  },
  {
    label: "Transporte",
    icons: { carro: Car, combustivel: Fuel, onibus: Bus, bicicleta: Bike, aviao: Plane, trem: TrainFront, local: MapPin },
  },
  {
    label: "Saúde e cuidados",
    icons: { saude: HeartPulse, remedio: Pill, medico: Stethoscope, academia: Dumbbell, beleza: Sparkles, salao: Scissors },
  },
  {
    label: "Compras e lazer",
    icons: {
      compras: ShoppingBag,
      roupas: Shirt,
      presente: Gift,
      ingresso: Ticket,
      jogos: Gamepad2,
      musica: Music,
      cinema: Film,
      tv: Tv,
      livros: BookOpen,
      festa: PartyPopper,
      ferias: Palmtree,
      eletronicos: Laptop,
      celular: Smartphone,
    },
  },
  {
    label: "Família",
    icons: { filhos: Baby, pets: PawPrint, educacao: GraduationCap, doacao: HandHeart, familia: Users },
  },
  {
    label: "Dinheiro",
    icons: {
      carteira: Wallet,
      banco: Landmark,
      empresa: Building2,
      cofrinho: PiggyBank,
      cartao: CreditCard,
      dinheiro: Banknote,
      moedas: Coins,
      trabalho: Briefcase,
      investimento: TrendingUp,
      cripto: Bitcoin,
      recibo: Receipt,
      imposto: Percent,
      emprestimo: HandCoins,
      assinatura: Repeat,
      seguro: Shield,
      protecao: Umbrella,
    },
  },
  {
    label: "Metas",
    icons: { meta: Target, conquista: Trophy, estrela: Star, outros: CircleDashed },
  },
];

const ALL: Record<string, LucideIcon> = Object.assign({}, ...ICON_GROUPS.map((g) => g.icons));

/** Ícone sugerido pelo nome, para categorias e contas sem ícone escolhido. */
const BY_NAME: Array<[RegExp, string]> = [
  [/aliment|restaurant|refei|delivery|ifood/, "refeicao"],
  [/mercado|supermerc/, "mercado"],
  [/transport|uber|taxi/, "carro"],
  [/combust|gasolin|\bposto/, "combustivel"],
  [/moradia|aluguel|condom/, "casa"],
  [/contas da casa|luz|energia/, "luz"],
  [/saude|farmac|medic/, "saude"],
  [/cuidados|beleza|estetica/, "beleza"],
  [/educa|escola|curso|faculdade/, "educacao"],
  [/lazer|entreten|diversao/, "ingresso"],
  [/compra|loja/, "compras"],
  [/assinatura|streaming/, "assinatura"],
  [/viagem|passage|hotel/, "aviao"],
  [/pet|veterin/, "pets"],
  [/presente/, "presente"],
  [/doac/, "doacao"],
  [/imposto|taxa|tribut|tarifa/, "imposto"],
  [/emprestimo|financiamento/, "emprestimo"],
  [/saque/, "dinheiro"],
  [/salario|encargo|benefici|pagamento|pro ?labore|honorario/, "trabalho"],
  [/invest|rendimento|aplicac|liberdade financ|aposentad|renda passiva/, "investimento"],
  [/reembolso|estorno|contabil/, "recibo"],
  [/renda extra|freela|bico|\bvendas?\b|distribuicao de lucro/, "moedas"],
  [/academia|esporte/, "academia"],
  [/vestu|roupa/, "roupas"],
  [/celular|telefon/, "celular"],
  [/internet/, "internet"],
  [/seguro/, "seguro"],
  [/filho|crianca|bebe/, "filhos"],
  [/reserva|emergencia|poupanc/, "cofrinho"],
  [/carteira|dinheiro/, "carteira"],
  [/carro|moto|veiculo/, "carro"],
  [/casa|apartamento|imovel/, "casa"],
  [/notebook|computador|eletron/, "eletronicos"],
];

export function suggestIcon(name: string): string | null {
  const n = normalizeDescription(name);
  for (const [re, key] of BY_NAME) if (re.test(n)) return key;
  return null;
}

/** Ícone automático: o logotipo, se o nome citar uma marca conhecida, ou o ícone sugerido. */
export function autoIcon(name: string): string | null {
  const brand = brandFor(name);
  return brand ? brandIcon(brand) : suggestIcon(name);
}

/** Ícone de um lançamento: o logotipo de quem recebeu vale mais que o ícone da categoria. */
export function payeeIcon(description: string, categoryIcon?: string | null): string | null | undefined {
  const brand = brandFor(description);
  return brand ? brandIcon(brand) : categoryIcon;
}

/** Logotipo recortado em círculo. A borda separa os logotipos pretos e brancos do fundo. */
export function BrandLogo({ brand, className = "size-10" }: { brand: Brand; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG pequeno do próprio app, sem o que otimizar
    <img src={`/marcas/${brand.key}.svg`} alt="" loading="lazy" decoding="async" className={`shrink-0 rounded-full border border-line object-cover ${className}`} />
  );
}

/** Só envia o ícone ao banco quando ele mudou. */
export const iconPatch = (before: string | null | undefined, after: string | null) =>
  after === (before ?? null) ? {} : { icon: after };

export function iconFor(key: string | null | undefined): LucideIcon | null {
  return key ? ALL[key] ?? null : null;
}

/**
 * Círculo com o ícone escolhido, o logotipo da marca citada no nome, o ícone
 * sugerido pelo nome ou, sem nenhum deles, a primeira letra do nome.
 */
export function EntityIcon({
  icon,
  name,
  color,
  fallback,
  size = "md",
}: {
  icon?: string | null;
  name: string;
  color: string;
  /** ícone usado quando não há escolha nem sugestão (ex.: banco para contas) */
  fallback?: LucideIcon | null;
  size?: "sm" | "md";
}) {
  const chosen = iconFor(icon);
  const brand = brandByIcon(icon) ?? (chosen ? null : brandFor(name));
  if (brand) return <BrandLogo brand={brand} className={size === "sm" ? "size-8" : "size-10"} />;
  const Icon = chosen ?? iconFor(suggestIcon(name)) ?? fallback ?? null;
  const box = size === "sm" ? "size-8 text-xs" : "size-10 text-sm";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-medium ${box}`}
      // o desenho puxa um pouco para a cor do texto: cores escuras continuam visíveis no tema escuro
      style={{ background: `color-mix(in oklab, ${color} 20%, transparent)`, color: `color-mix(in oklab, ${color} 72%, var(--ink))` }}
      aria-hidden
    >
      {Icon ? createElement(Icon, { className: size === "sm" ? "size-4" : "size-5" }) : name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Ícones sobrepostos ("Nubank, Inter, +2"), para mostrar de onde saiu o dinheiro sem ocupar espaço. */
export function IconStack({ items, max = 3 }: { items: Array<{ key: string; icon?: string | null; name: string; color: string; fallback?: LucideIcon }>; max?: number }) {
  if (items.length === 0) return null;
  // conta e cartão do mesmo banco têm o mesmo logotipo: aparece uma vez só
  const seen = new Set<string>();
  const unique = items.filter((i) => {
    const brand = brandByIcon(i.icon) ?? (i.icon ? null : brandFor(i.name));
    if (!brand) return true;
    if (seen.has(brand.key)) return false;
    seen.add(brand.key);
    return true;
  });
  const shown = unique.slice(0, max);
  const rest = unique.length - shown.length;
  return (
    <span className="flex shrink-0 pl-2.5" role="img" aria-label={items.map((i) => i.name).join(", ")}>
      {shown.map((i) => (
        // fundo opaco: o ícone é translúcido e deixaria ver o de baixo
        <span key={i.key} className="-ml-2.5 rounded-full bg-surface ring-2 ring-surface">
          <EntityIcon icon={i.icon} name={i.name} color={i.color} fallback={i.fallback} />
        </span>
      ))}
      {rest > 0 ? <span className="fill -ml-2.5 flex size-10 items-center justify-center rounded-full text-xs font-medium ring-2 ring-surface">+{rest}</span> : null}
    </span>
  );
}

/** Galeria para escolher um ícone. Tocar no escolhido de novo volta ao automático. */
export function IconPicker({
  value,
  onChange,
  color,
  suggested,
  brands,
}: {
  value: string | null;
  onChange: (key: string | null) => void;
  color: string;
  /** ícone automático, mostrado quando nada foi escolhido */
  suggested: string | null;
  /** onde ficam os logotipos: antes dos ícones (contas e cartões) ou depois; sem o valor, não aparecem */
  brands?: "first" | "last";
}) {
  const [search, setSearch] = useState("");
  const current = value ?? suggested;
  const term = normalizeDescription(search);
  const hit = (...names: string[]) => !term || names.some((n) => normalizeDescription(n).includes(term));

  const option = (key: string, label: string, content: ReactNode, logo = false) => {
    const on = current === key;
    return (
      <button
        key={key}
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={label}
        title={label}
        onClick={() => onChange(value === key ? null : key)}
        className={`flex aspect-square items-center justify-center rounded-full border border-line text-ink-2 hover:bg-surface-2 ${logo && on ? "ring-2 ring-brand ring-offset-2 ring-offset-surface" : ""}`}
        style={on && !logo ? { background: `color-mix(in oklab, ${color} 22%, transparent)`, color, borderColor: color } : undefined}
      >
        {content}
      </button>
    );
  };
  const group = (label: string, items: ReactNode[]) =>
    items.length === 0 ? null : (
      <div key={label}>
        <p className="mb-1.5 text-xs font-medium text-ink-2">{label}</p>
        <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label={`Ícones: ${label}`}>
          {items}
        </div>
      </div>
    );

  const icons = ICON_GROUPS.map((g) =>
    group(
      g.label,
      Object.entries(g.icons)
        .filter(([key]) => hit(key, g.label))
        .map(([key, Icon]) => option(key, key, <Icon className="size-5" />)),
    ),
  );
  // em contas e cartões, os bancos vêm antes das lojas
  const ordered = brands === "first" ? [...BRAND_GROUPS].sort((a, b) => Number(b.label.startsWith("Ban")) - Number(a.label.startsWith("Ban"))) : BRAND_GROUPS;
  const logos = !brands
    ? []
    : ordered.map((g) =>
        group(
          g.label,
          g.brands.filter((b) => hit(b.label, b.key)).map((b) => option(brandIcon(b), b.label, <BrandLogo brand={b} className="size-full border-0" />, true)),
        ),
      );
  const sections = (brands === "first" ? [...logos, ...icons] : [...icons, ...logos]).filter(Boolean);

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        {value ? "Toque no ícone escolhido para voltar ao automático." : suggested ? "Escolhido automaticamente pelo nome." : "Sem ícone: aparece a inicial do nome."}
      </p>
      {brands ? (
        <input
          type="search"
          className="field"
          aria-label="Buscar ícone ou marca"
          placeholder="Buscar ícone ou marca"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          // Enter aqui só busca; não envia o formulário em volta
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      ) : null}
      <div className="max-h-64 space-y-3 overflow-y-auto p-1">
        {sections.length > 0 ? sections : <p className="py-3 text-center text-sm text-muted">Nada encontrado. Tente outro nome.</p>}
      </div>
    </div>
  );
}
