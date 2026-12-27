# Logotipos de marcas

Os arquivos de `public/marcas/` reproduzem marcas que pertencem às respectivas empresas. O Granaa os usa apenas para identificar o banco, o cartão ou o estabelecimento de um lançamento. O uso não indica parceria, patrocínio nem aprovação dessas empresas, e a licença do código do Granaa não cobre os logotipos.

Origem dos desenhos, todos minimizados com o SVGO e conferidos para não conter código nem endereço externo:

- bancos, cartões, benefícios e parte das lojas: pacote npm [`react-bancos`](https://www.npmjs.com/package/react-bancos) 0.11.0;
- Netflix, Spotify, YouTube, HBO Max, Apple, Paramount+, Crunchyroll, Deezer, Uber, Shopee, AliExpress, Airbnb, Steam, PlayStation, Google, Notion, Dropbox, Tinder, Duolingo, Vivo, Starbucks, McDonald's, Burger King, Shell, GitHub, Twitch, Audible, Claude e Zoom: pacote npm [`simple-icons`](https://www.npmjs.com/package/simple-icons) 16.41.0, com o fundo acrescentado aqui;
- Disney+, Microsoft, Xbox, ChatGPT, Canva, LinkedIn, Adobe, Nintendo e Mercado Livre: pacote npm [`@edusites/icons`](https://www.npmjs.com/package/@edusites/icons) 1.13.0, com o fundo acrescentado aqui.

Para acrescentar uma marca, ponha o SVG quadrado em `public/marcas/<chave>.svg` e inclua a chave, o nome e a expressão de reconhecimento em `src/lib/brands.ts`. Se uma empresa pedir a retirada do logotipo, apague os dois: o app volta a mostrar o ícone comum.
