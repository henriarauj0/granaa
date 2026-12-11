// Frases da tela de abertura, no formato de meme, sobre a vida financeira.
// Textos originais do Granaa; o emoji faz o papel da imagem do meme.

export interface LoadingMeme {
  emoji: string;
  /** "\n" quebra a linha, como nos memes de duas falas */
  text: string;
}

export const LOADING_MEMES: LoadingMeme[] = [
  { emoji: "💸", text: "Salário: chegou, viu e foi embora." },
  { emoji: "🧾", text: "Ninguém:\nO boleto às 23h59: “oi, sumida”" },
  { emoji: "☕", text: "Eu: preciso economizar.\nTambém eu: só mais um cafezinho de R$ 18." },
  { emoji: "🛵", text: "Spoiler: foi no delivery." },
  { emoji: "💳", text: "Cartão de crédito não é renda extra.\nRepita comigo." },
  { emoji: "📉", text: "Minha conta no dia 5: 😎\nMinha conta no dia 25: 🫠" },
  { emoji: "🧘", text: "Respira. A fatura é só um número.\nUm número grande, mas só um número." },
  { emoji: "🐷", text: "Cofrinho: cheio de intenção,\nvazio de moeda." },
  { emoji: "📆", text: "Parcelado em 12×:\nproblema do você de março." },
  { emoji: "🔮", text: "Seu eu do futuro mandou agradecer\npor você abrir este app." },
  { emoji: "🛒", text: "Fui comprar pão.\nVoltei com R$ 87 em coisas." },
  { emoji: "🎢", text: "O mês financeiro começa no topo\ne termina no looping." },
  { emoji: "🕵️", text: "Investigando para onde foi o seu dinheiro…\nPista: tem entrega grátis." },
  { emoji: "🌱", text: "Rico é quem anota.\nO resto é palpite." },
  { emoji: "⏳", text: "Pix enviado.\nArrependimento em processamento." },
  { emoji: "🏃", text: "Dinheiro na conta é igual visita:\nchega e já vai embora." },
  { emoji: "🎯", text: "Meta do mês: chegar no dia 30\ncom algo além de esperança." },
  { emoji: "🧮", text: "Calculando quantos cafés\ncabem na sua meta…" },
  { emoji: "🪙", text: "Cada centavo conta.\nInclusive aquele que sumiu." },
  { emoji: "📦", text: "Frete grátis acima de R$ 150.\nEu só precisava de R$ 12." },
  { emoji: "🙈", text: "Bora ver o estrago?\nPrometo não julgar." },
  { emoji: "🍕", text: "Pedi uma pizza para comemorar\nque economizei no mercado." },
  { emoji: "🏷️", text: "Liquidação: economizei comprando\no que eu não ia comprar." },
  { emoji: "📊", text: "Organizando seus números.\nEles também querem paz." },
];
