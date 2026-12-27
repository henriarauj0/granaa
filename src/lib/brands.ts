// Marcas reconhecidas pelo nome, para mostrar o logotipo no lugar do ícone genérico.
//
// Os desenhos ficam em public/marcas/<chave>.svg. A chave é gravada no banco como
// "marca:<chave>" quando o usuário escolhe o logotipo, então nunca deve mudar.
// Os logotipos pertencem aos seus donos e servem só para identificar a empresa da
// conta, do cartão ou da compra (origem dos arquivos em docs/marcas.md).

export interface Brand {
  key: string;
  label: string;
  /** testado no nome sem acentos, em minúsculas e só com letras e números */
  match: RegExp;
}

// A ordem importa: dentro da lista toda, a primeira marca que combinar vence.
// Nomes que também são palavras comuns ("inter", "next", "neon", "porto", "azul")
// só valem sozinhos ou junto de uma palavra que confirme a marca.
export const BRAND_GROUPS: Array<{ label: string; brands: Brand[] }> = [
  {
    label: "Assinaturas e serviços digitais",
    brands: [
      { key: "netflix", label: "Netflix", match: /\bnetflix\b/ },
      { key: "amazonprime", label: "Amazon Prime", match: /\b(amazon ?prime|prime ?video|amazonprime\w*)\b/ },
      { key: "spotify", label: "Spotify", match: /\bspotify\b/ },
      { key: "disneyplus", label: "Disney+", match: /\bdisney ?(plus)?\b/ },
      { key: "hbomax", label: "HBO Max", match: /\b(hbo ?(max)?)\b|^max$/ },
      { key: "youtubemusic", label: "YouTube Music", match: /\byoutube ?music\b/ },
      { key: "youtube", label: "YouTube", match: /\byoutube\w*\b/ },
      { key: "appletv", label: "Apple TV", match: /\bapple ?tv\b/ },
      { key: "applemusic", label: "Apple Music", match: /\bapple ?music\b/ },
      { key: "icloud", label: "iCloud", match: /\bicloud\b/ },
      { key: "apple", label: "Apple", match: /\b(apple(?! ?pay)|itunes)\b/ },
      { key: "paramountplus", label: "Paramount+", match: /\bparamount ?(plus)?\b/ },
      { key: "crunchyroll", label: "Crunchyroll", match: /\bcrunchyroll\b/ },
      { key: "deezer", label: "Deezer", match: /\bdeezer\b/ },
      { key: "audible", label: "Audible", match: /\baudible\b/ },
      { key: "chatgpt", label: "ChatGPT", match: /\b(chat ?gpt|openai)\b/ },
      { key: "claude", label: "Claude", match: /\b(anthropic|claude ?(ai|pro|max)|claude ai)\b|^claude$/ },
      { key: "canva", label: "Canva", match: /\bcanva\b/ },
      { key: "adobe", label: "Adobe", match: /\badobe\b/ },
      { key: "microsoft", label: "Microsoft", match: /\b(microsoft|office ?365|onedrive)\b/ },
      { key: "googledrive", label: "Google Drive", match: /\bgoogle ?(drive|one|storage)\b/ },
      { key: "google", label: "Google", match: /\bgoogle(?! ?pay)\b/ },
      { key: "dropbox", label: "Dropbox", match: /\bdropbox\b/ },
      { key: "notion", label: "Notion", match: /\bnotion\b/ },
      { key: "zoom", label: "Zoom", match: /\bzoom (us|video|com|pro)\b|^zoom$/ },
      { key: "github", label: "GitHub", match: /\bgithub\b/ },
      { key: "linkedin", label: "LinkedIn", match: /\blinkedin\b/ },
      { key: "duolingo", label: "Duolingo", match: /\bduolingo\b/ },
      { key: "tinder", label: "Tinder", match: /\btinder\b/ },
      { key: "twitch", label: "Twitch", match: /\btwitch\b/ },
      { key: "playstation", label: "PlayStation", match: /\b(playstation|psn|ps plus)\b/ },
      { key: "xbox", label: "Xbox", match: /\bxbox\b/ },
      { key: "nintendo", label: "Nintendo", match: /\bnintendo\b/ },
      { key: "steam", label: "Steam", match: /\bsteam(games|powered)?\b/ },
      { key: "vivo", label: "Vivo", match: /\b(vivo (movel|fibra|fixo|celular|internet|controle|pos|pre|easy|sa)|telefonica|(conta|fatura|plano|internet) (da )?vivo)\b|^vivo$/ },
    ],
  },
  {
    label: "Lojas, comida e transporte",
    brands: [
      { key: "amazon", label: "Amazon", match: /\b(amazon(?!i|as|en)\w*|amzn\w*)\b/ },
      { key: "mercadolivre", label: "Mercado Livre", match: /\b(mercado ?livre|mercadolivre\w*|meli)\b/ },
      { key: "shopee", label: "Shopee", match: /\bshopee\b/ },
      { key: "aliexpress", label: "AliExpress", match: /\bali ?express\b/ },
      { key: "ifood", label: "iFood", match: /\b(ifood|ifd)\w*\b/ },
      { key: "uber", label: "Uber", match: /\buber(?!lan|ab)\w*\b/ },
      { key: "99pay", label: "99", match: /\b99 ?(app|pop|taxi|pay|food|tecnologia)\b|^99$/ },
      { key: "airbnb", label: "Airbnb", match: /\bairbnb\b/ },
      { key: "decolar", label: "Decolar", match: /\bdecolar( com)?\b/ },
      { key: "latampass", label: "LATAM", match: /\blatam\b/ },
      { key: "azul", label: "Azul", match: /\bazul (linhas|viagens|fidelidade)\b|\btudoazul\b|^azul$/ },
      { key: "mcdonalds", label: "McDonald's", match: /\b(mc ?donald ?s?|arcos dourados)\b/ },
      { key: "burgerking", label: "Burger King", match: /\b(burger ?king|bk brasil)\b/ },
      { key: "starbucks", label: "Starbucks", match: /\bstarbucks\b/ },
      { key: "shell", label: "Shell", match: /\bshell\b/ },
      { key: "carrefour", label: "Carrefour", match: /\bcarrefour\b/ },
      { key: "atacadao", label: "Atacadão", match: /\batacadao\b/ },
      { key: "magalupay", label: "Magalu", match: /\b(magalu\w*|magazine luiza)\b/ },
      { key: "americanas", label: "Americanas", match: /\b(lojas )?americanas\b/ },
      { key: "casasbahia", label: "Casas Bahia", match: /\bcasas ?bahia\b/ },
      { key: "renner", label: "Renner", match: /\brenner\b/ },
      { key: "riachuelo", label: "Riachuelo", match: /\b(lojas|cartao) riachuelo\b|^riachuelo$/ },
      { key: "cea", label: "C&A", match: /\bc a modas\b|^c a$/ },
      { key: "marisa", label: "Marisa", match: /\b(lojas|cartao) marisa\b/ },
      { key: "pernambucanas", label: "Pernambucanas", match: /\bpernambucanas\b/ },
      { key: "havan", label: "Havan", match: /\bhavan\b/ },
      { key: "kabum", label: "KaBuM!", match: /\bkabum\b/ },
      { key: "samsung", label: "Samsung", match: /\bsamsung\b/ },
    ],
  },
  {
    label: "Bancos e contas digitais",
    brands: [
      { key: "nubankultravioleta", label: "Nubank Ultravioleta", match: /\bultravioleta\b/ },
      { key: "nubank", label: "Nubank", match: /\b(nubank|nu pagamentos|nuconta)\b/ },
      { key: "itaupersonnalite", label: "Itaú Personnalité", match: /\bpersonnalite\b/ },
      { key: "itau", label: "Itaú", match: /\b(itau|itaucard)\b/ },
      { key: "bradesco", label: "Bradesco", match: /\bbradesco\w*\b/ },
      { key: "bancodobrasil", label: "Banco do Brasil", match: /\b(banco do brasil|bb|ourocard)\b/ },
      { key: "caixa", label: "Caixa", match: /\bcaixa (economica|federal|tem|visa|mastercard|elo|poupanca)\b|\bcef\b|^(conta |cartao |poupanca |banco )?caixa$/ },
      { key: "santander", label: "Santander", match: /\bsantander\b/ },
      { key: "inter", label: "Inter", match: /\b(banco|cartao|conta|fatura|cdb|lci|lca) inter\b|\binter (black|gold|platinum|win|mastercard|prime|medium|empresas|pj)\b|^inter$/ },
      { key: "c6bank", label: "C6 Bank", match: /\bc6\b/ },
      { key: "btgpactual", label: "BTG Pactual", match: /\bbtg\b/ },
      { key: "xp", label: "XP", match: /\bxp\b/ },
      { key: "mercadopago", label: "Mercado Pago", match: /\bmercado ?pago\b/ },
      { key: "picpay", label: "PicPay", match: /\bpic ?pay\b/ },
      { key: "pagbank", label: "PagBank", match: /\b(pagbank|pag ?seguro)\b/ },
      { key: "neon", label: "Neon", match: /\b(banco|cartao|conta|fatura) neon\b|^neon$/ },
      { key: "next", label: "Next", match: /\b(banco|cartao|conta|fatura) next\b|^next$/ },
      { key: "original", label: "Banco Original", match: /\bbanco original\b/ },
      { key: "pan", label: "Banco Pan", match: /\b(banco|cartao|conta|fatura) pan\b/ },
      { key: "bmg", label: "BMG", match: /\bbmg\b/ },
      { key: "safra", label: "Safra", match: /\b(banco|cartao|conta|fatura) safra\b|^safra$/ },
      { key: "sicoob", label: "Sicoob", match: /\bsicoob\b/ },
      { key: "sicredi", label: "Sicredi", match: /\bsicredi\b/ },
      { key: "bancodaamazonia", label: "Banco da Amazônia", match: /\b(banco da amazonia|basa)\b/ },
      { key: "bancodonordeste", label: "Banco do Nordeste", match: /\bbanco do nordeste\b/ },
      { key: "banrisul", label: "Banrisul", match: /\bbanrisul\b/ },
      { key: "brb", label: "BRB", match: /\bbrb\b/ },
      { key: "banpara", label: "Banpará", match: /\bbanpara\b/ },
      { key: "banestes", label: "Banestes", match: /\bbanestes\b/ },
      { key: "banese", label: "Banese", match: /\bbanese\b/ },
      { key: "bv", label: "Banco BV", match: /\b(banco|cartao|conta|fatura) bv\b|^bv$/ },
      { key: "digio", label: "Digio", match: /\bdigio\b/ },
      { key: "willbank", label: "Will Bank", match: /\bwill ?bank\b/ },
      { key: "wise", label: "Wise", match: /\bwise\b/ },
      { key: "nomad", label: "Nomad", match: /\bnomad\b/ },
      { key: "revolut", label: "Revolut", match: /\brevolut\b/ },
      { key: "paypal", label: "PayPal", match: /\bpaypal\b/ },
      { key: "porto", label: "Porto", match: /\bporto (seguro|bank)\b|\bcartao porto\b/ },
      { key: "agibank", label: "Agibank", match: /\bagibank\b/ },
      { key: "daycoval", label: "Daycoval", match: /\bdaycoval\b/ },
      { key: "mercantil", label: "Banco Mercantil", match: /\bbanco mercantil\b/ },
      { key: "sofisa", label: "Sofisa", match: /\bsofisa\b/ },
      { key: "cora", label: "Cora", match: /\b(banco|conta|cartao) cora\b|^cora$/ },
      { key: "asaas", label: "Asaas", match: /\basaas\b/ },
      { key: "efibank", label: "Efí Bank", match: /\b(efi ?bank|gerencianet)\b/ },
      { key: "stone", label: "Stone", match: /\bstone (pagamentos|instituicao)\b|\bconta stone\b|^stone$/ },
      { key: "infinitepay", label: "InfinitePay", match: /\binfinite ?pay\b/ },
      { key: "sumup", label: "SumUp", match: /\bsumup\b/ },
      { key: "recargapay", label: "RecargaPay", match: /\brecarga ?pay\b/ },
      { key: "cresol", label: "Cresol", match: /\bcresol\b/ },
      { key: "unicred", label: "Unicred", match: /\bunicred\b/ },
      { key: "ailos", label: "Ailos", match: /\b(ailos|viacredi)\b/ },
      { key: "rico", label: "Rico", match: /\brico (investimentos|corretora)\b|\b(corretora|conta|cartao) rico\b|^rico$/ },
      { key: "toro", label: "Toro", match: /\btoro investimentos\b|^toro$/ },
      { key: "avenue", label: "Avenue", match: /\bavenue (securities|corretora)\b|^avenue$/ },
      { key: "binance", label: "Binance", match: /\bbinance\b/ },
      { key: "mercadobitcoin", label: "Mercado Bitcoin", match: /\bmercado ?bitcoin\b/ },
      { key: "coinbase", label: "Coinbase", match: /\bcoinbase\b/ },
    ],
  },
  {
    label: "Bandeiras e benefícios",
    brands: [
      { key: "visa", label: "Visa", match: /^(cartao )?visa\b/ },
      { key: "mastercard", label: "Mastercard", match: /\bmaster ?card\b/ },
      { key: "amex", label: "American Express", match: /\b(american express|amex)\b/ },
      { key: "hipercard", label: "Hipercard", match: /\bhipercard\b/ },
      { key: "alelo", label: "Alelo", match: /\balelo\b/ },
      { key: "ticket", label: "Ticket", match: /\bticket (restaurante|alimentacao|refeicao|log)\b/ },
      { key: "pluxee", label: "Pluxee", match: /\b(pluxee|sodexo)\b/ },
      { key: "vrbeneficios", label: "VR", match: /\bvr (beneficios|refeicao|alimentacao)\b|^vr$/ },
      { key: "caju", label: "Caju", match: /\b(cartao caju|caju beneficios)\b/ },
      { key: "flash", label: "Flash", match: /\b(cartao flash|flash (beneficios|app))\b/ },
      { key: "swile", label: "Swile", match: /\bswile\b/ },
      { key: "livelo", label: "Livelo", match: /\blivelo\b/ },
      { key: "meliuz", label: "Méliuz", match: /\bmeliuz\b/ },
    ],
  },
];

const BRANDS = BRAND_GROUPS.flatMap((g) => g.brands);
const BY_KEY = new Map(BRANDS.map((b) => [b.key, b]));
const PREFIX = "marca:";

/** Valor gravado na coluna `icon` quando o usuário escolhe um logotipo. */
export const brandIcon = (brand: Brand) => PREFIX + brand.key;

export const brandByIcon = (icon: string | null | undefined): Brand | null =>
  icon?.startsWith(PREFIX) ? BY_KEY.get(icon.slice(PREFIX.length)) ?? null : null;

// diferente do normalizador da importação, este mantém os números ("C6", "99")
const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const cache = new Map<string, Brand | null>();

/** Marca citada num nome ("NETFLIX.COM", "Cartão Nubank"), ou null. */
export function brandFor(name: string): Brand | null {
  let found = cache.get(name);
  if (found === undefined) {
    const n = clean(name);
    found = BRANDS.find((b) => b.match.test(n)) ?? null;
    cache.set(name, found);
  }
  return found;
}
