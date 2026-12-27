<p align="center">
  <img src="public/icon-192.png" width="96" height="96" alt="Logotipo do Granaa">
</p>

<h1 align="center">Granaa</h1>

<p align="center">
  Controle financeiro pessoal, simples e feito para o celular.<br>
  Acompanhe cada centavo que entra e sai, organize os gastos do dia a dia, controle cartões de crédito e acompanhe suas metas de economia.
</p>

<p align="center">
  <img src="docs/telas/inicio.png" width="230" alt="Tela inicial com saldo, resumo do mês e faturas">
  <img src="docs/telas/cartao.png" width="230" alt="Fatura do cartão de crédito com compras parceladas">
  <img src="docs/telas/metas.png" width="230" alt="Metas de economia com progresso e valor mensal sugerido">
</p>

O Granaa é um aplicativo web que pode ser instalado na tela inicial do celular, no iPhone ou no Android, e funciona como um app comum. Ele roda nos planos gratuitos do [Supabase](https://supabase.com) e da [Vercel](https://vercel.com). Este README explica como ele funciona. Os termos de uso do código estão em [Licença](#licença).

## Funcionalidades

**Lançamentos.** Registre despesas, receitas e transferências entre contas em poucos toques, com categoria, data e observação. A lista mostra os lançamentos agrupados por dia, com busca e filtros por tipo, conta, cartão e categoria, e pode ser vista por mês ou por um dia específico (botão de calendário). Tocar num lançamento abre a edição, onde também dá para excluí-lo. Em **Selecionar**, você marca vários lançamentos (ou todos os da tela) para excluir de uma vez ou trocar a categoria.

**Contas.** Cadastre conta corrente, poupança, carteira e investimentos. O saldo de cada conta é calculado a partir do saldo inicial e dos lançamentos. Se ele não bater com o banco, por exemplo depois de importar um extrato, edite a conta e informe o **saldo de hoje**. O app guarda esse valor como saldo conferido naquela data: lançamentos com data anterior ao acerto ficam no histórico e nos relatórios, mas não mudam o saldo; os posteriores somam ou subtraem normalmente.

**Recorrentes.** Em Mais → Recorrentes, cadastre aluguel, internet, assinaturas e salário com o dia do mês. O app lança cada um sozinho quando o dia chega (em meses mais curtos, no último dia) e não refaz um mês que você apagou. Ao criar um lançamento, a opção **Repetir todo mês** faz o mesmo. A tela mostra quanto é fixo por mês e por ano e baixa um arquivo de calendário com os vencimentos das faturas e das contas fixas, com aviso na véspera às 9h.

**Limites por categoria.** Ao editar uma categoria de despesa, defina um limite por mês. O início mostra o andamento de cada limite, avisa a partir de 80% e quando passar do valor, e lista os vencimentos dos próximos dez dias.

**Cartões de crédito.** Informe os dias de fechamento e de vencimento, e o Granaa coloca cada compra na fatura certa. Compras parceladas, em até 24 vezes, são distribuídas automaticamente pelas faturas seguintes. A fatura mostra a situação (aberta, fechada, vencida ou paga), permite registrar o pagamento e acompanha o limite disponível. A tela tem três abas: faturas (em lista ou calendário), compras parceladas em aberto e limites.

**Metas.** Crie a meta em cinco passos, a partir de uma sugestão pronta ou do zero, com um valor-alvo e, se quiser, um prazo. O app mostra o progresso e quanto acumular por mês para chegar lá. A meta é um parâmetro de acompanhamento: você informa o valor acumulado, que pode estar distribuído em várias contas e investimentos.

**Importação de extratos.** Importe arquivos OFX, CSV ou Excel 97-2003 (.xls) exportados pelo banco. Antes de salvar, o app mostra uma prévia em que você confere cada linha. Ele também:

- sugere a categoria com base no seu histórico, em palavras-chave e na categoria informada pelo próprio banco;
- reconhece linhas já importadas e não as duplica;
- identifica transferências entre as suas próprias contas (Pix para o seu nome, aplicações e resgates) e permite registrá-las como transferência, em vez de receita ou despesa;
- pareia estornos e cancelamentos com a compra original e deixa os dois de fora;
- deixa de fora, por padrão, os pagamentos de fatura, para o gasto do cartão não ser contado duas vezes.

O arquivo é lido no próprio aparelho. Só os lançamentos que você confirmar são enviados ao banco de dados.

**Painel inicial.** O topo mostra o total de gastos da semana, do mês ou do ano, quanto ele representa do que entrou e a comparação com o período anterior até o mesmo dia. Abaixo ficam o gasto médio por dia, o que sobrou, as contas fixas, o uso dos limites, as faturas de cada cartão, um resumo do período feito por regras fixas (sem inteligência artificial), os vencimentos, os últimos lançamentos e as metas. O sino reúne os avisos de vencimento e de limite, e o olho oculta todos os valores da tela.

**Gastos.** Em **Ver tudo**, no início, um gráfico de barras mostra os gastos por semana, mês, seis meses ou ano, com os principais estabelecimentos e a participação de cada categoria. Tocar numa categoria lista os lançamentos que formam o total.

**Investimentos.** Cadastre cada investimento com a classe (renda fixa, Tesouro Direto, ações, fundos imobiliários, ETFs e exterior, fundos, previdência, criptomoedas ou outros) e o valor de hoje, e registre aportes, resgates e atualizações de saldo. A tela mostra o patrimônio, a maior posição, o aporte médio mensal dos últimos 12 meses, a distribuição da carteira por ativo ou por classe e um gráfico de aportes e resgates dos últimos seis meses. O valor de cada investimento parte do último saldo informado, somando os aportes e subtraindo os resgates feitos depois dele. Os investimentos não movimentam as contas nem entram nas despesas.

**Apple Pay no iPhone.** Em **Mais → Apple Pay**, cada pessoa gera uma chave pessoal e segue o passo a passo para criar uma automação no app Atalhos (iOS 17 ou mais novo). A cada pagamento por aproximação, a compra entra sozinha como despesa: no cartão de crédito com o mesmo nome do cartão da Carteira, numa conta com o mesmo nome ou na conta padrão escolhida. A categoria repete a da última compra no mesmo estabelecimento. A chave só permite registrar despesas na conta do próprio dono, fica guardada no banco apenas como hash e pode ser trocada ou desligada a qualquer momento. Não é preciso publicar o app na App Store.

**Perfil Empresa.** Toque no seu nome, no topo do início, para criar uma empresa e alternar entre ela e as finanças pessoais. A empresa tem contas, cartões, categorias e lançamentos próprios, num visual preto. O início dela divide o que saiu em fornecedores, funcionários, impostos, sócios e outros custos, separa crédito (cartão) de débito (débito, Pix e boleto) e mostra os vencimentos.

- **A pagar e a receber:** cada conta tem vencimento e situação (a vencer, vencida ou paga). Marcar como paga cria o lançamento; excluir esse lançamento reabre a conta.
- **Fornecedores:** quanto foi gasto com cada um em 12 meses, o que está em aberto e o histórico.
- **Equipe:** salário, encargos e benefícios informados por você. Um botão gera as contas a pagar da folha do mês, sem repetir as que já existem. O app não calcula folha, INSS nem FGTS.
- **Pró-labore:** um registro cria a saída na empresa e a entrada nas suas finanças pessoais.
- **Donos:** quem criou a empresa convida outros donos por link. Todos veem tudo da empresa, inclusive os salários, e ninguém vê as finanças pessoais do outro.

O perfil Empresa depende da migração `20261228000000_perfil_empresa.sql`. O atalho do Apple Pay lança só nas finanças pessoais.

**Exportação para planilha.** Na tela de lançamentos, o botão **Exportar planilha** gera um arquivo .xlsx com o que está na tela (mês e filtros aplicados) ou com todo o histórico. A planilha tem duas abas: a lista de lançamentos, com data, descrição, tipo, categoria, conta ou cartão, parcela, valor e observações, e um resumo com receitas, despesas, resultado e gastos por categoria. O arquivo é gerado no próprio aparelho e abre no Excel, no Google Planilhas e no Numbers.

**Aparência.** O tema padrão é o escuro, em verde profundo com superfícies de vidro. Em **Mais → Aparência**, escolha também o claro ou o automático, que segue a configuração do aparelho. A escolha fica salva no aparelho.

**Ícones e logotipos.** Quando o nome de uma conta, de um cartão, de uma assinatura ou de um lançamento cita uma marca conhecida (bancos, Netflix, Amazon, iFood, Uber e outras), o app mostra o logotipo dela. Nos demais casos, sugere um ícone pelo nome. Categorias, contas e cartões também podem ter um ícone ou logotipo escolhido numa galeria com busca; metas, um ícone. Os logotipos pertencem às respectivas empresas e servem só para identificá-las (veja [docs/marcas.md](docs/marcas.md)).

**Foto de perfil.** Em **Mais → Seu perfil**, você pode pôr uma foto, que aparece no início. O app corta e reduz a imagem no próprio aparelho e descarta os metadados, como o local onde a foto foi tirada. Só você e as pessoas com quem compartilha suas finanças têm acesso a ela.

**Gráficos.** Os gastos por categoria aparecem num gráfico de rosca nas telas de gastos e de lançamentos. Tocar numa fatia abre a categoria ou filtra a lista de lançamentos.

<p align="center">
  <img src="docs/telas/novo-lancamento.png" width="230" alt="Novo lançamento parcelado no cartão">
  <img src="docs/telas/lancamentos.png" width="230" alt="Lista de lançamentos agrupados por dia">
  <img src="docs/telas/inicio-escuro.png" width="230" alt="Tela inicial no modo escuro">
</p>

## Como as contas são feitas

- **Compras no cartão** contam como despesa na data da compra. Em compras parceladas, cada parcela conta no seu próprio mês.
- **Pagamento de fatura** apenas tira o dinheiro da conta e abate a fatura. Não conta como despesa de novo.
- **Transferências entre contas** não são receita nem despesa.
- **Saldo da conta** considera o saldo inicial e os lançamentos com data até hoje. Depois de um acerto com o banco, parte do saldo conferido e soma só os lançamentos posteriores ao acerto.
- **Fatura:** uma compra feita a partir do dia de fechamento entra na fatura seguinte.

## Privacidade e segurança

Cada pessoa tem a sua conta e enxerga apenas os próprios dados, a menos que dê acesso a alguém em **Mais → Compartilhar**. O acesso é por um link de convite de uso único, que vale 7 dias; quem aceita vê e edita as finanças de quem convidou (menos o atalho do Apple Pay), quem convidou vê o e-mail de quem entrou, e os dois podem desfazer o acesso a qualquer momento. Essa separação é garantida no banco de dados por Row Level Security do Postgres, e não só pelo app. Uma pessoa não consegue ler, alterar nem vincular lançamentos às contas, cartões ou categorias de outra. O app guarda apenas o que você digita ou importa e não se conecta às suas contas bancárias.

## Instalação no celular

Abra o endereço no navegador do celular. No iPhone, use **Compartilhar → Adicionar à Tela de Início**. No Android, use **⋮ → Instalar app**.

## Problemas comuns

| O que aparece | Causa provável e solução |
| --- | --- |
| "Index of /" com uma lista de arquivos | O projeto foi publicado como site estático. Confirme que o **Framework Preset** é **Next.js**, que o **Root Directory** está vazio e faça um novo deploy. O `vercel.json` do repositório já define o preset. |
| "Falta configurar o banco de dados" | As variáveis não estavam cadastradas no momento da compilação. Cadastre-as e faça um novo deploy. |
| O endereço definitivo não muda depois de um deploy | O deploy foi feito como *Preview*. Em **Settings → Environments → Production**, confira se a branch de produção é a branch principal do repositório. |
| O link de recuperação de senha abre o endereço errado | Ajuste **Site URL** e **Redirect URLs** no Supabase. |
| A tela do Apple Pay não mostra "Configurar em 3 passos" | Falta `NEXT_PUBLIC_APPLE_SHORTCUT_URL` na Vercel com o link do iCloud do atalho "Granaa Apple Pay" (ou um novo deploy depois de criá-la). Só links `https://www.icloud.com/shortcuts/...` são aceitos. |
| O botão "Continuar com o Google" não aparece | Falta a variável `NEXT_PUBLIC_GOOGLE_LOGIN=1` na Vercel (ou um novo deploy depois de criá-la). |
| "Continuar com o Google" abre uma página de erro do Supabase | O Google não está ligado em **Authentication → Providers → Google**, ou falta `https://<seu-domínio>/entrar` em **Redirect URLs**. No Google Cloud, a URI de redirecionamento autorizada precisa ser `https://<projeto>.supabase.co/auth/v1/callback`. |

## Desenvolvimento

Requisitos: Node.js 22 e Docker, para rodar o Supabase localmente.

```bash
npm install
```

```bash
npx supabase start
```

```bash
cp .env.example .env.local
```

Preencha o `.env.local` com a URL e a *publishable key* exibidas pelo `supabase start` e rode o comando abaixo. A variável `NEXT_PUBLIC_TURNSTILE_SITE_KEY` é opcional: com ela, as telas de entrar, criar conta e recuperar senha mostram a verificação anti-robô do Cloudflare Turnstile. Em produção, publique o app com essa variável antes de ligar o CAPTCHA no Supabase (Authentication → Bot and Abuse Protection), onde fica a chave secreta.

```bash
npm run dev
```

Verificações:

```bash
npm test
```

```bash
npm run typecheck && npm run lint && npm run build
```

### Tecnologias

[Next.js](https://nextjs.org) e React, [Tailwind CSS](https://tailwindcss.com), [Supabase](https://supabase.com) (Postgres, autenticação e Row Level Security), [Lucide](https://lucide.dev) para os ícones e [Vitest](https://vitest.dev) para os testes. A leitura de arquivos .xls e a geração de arquivos .xlsx são feitas por código próprio, sem dependências externas.

### Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `supabase/migrations/` | Tabelas, regras de segurança e dados iniciais de cada novo usuário |
| `src/lib/finance.ts` | Faturas, saldos, resumo do mês e metas |
| `src/lib/import/` | Leitura de OFX, CSV e XLS, categorização e detecção de transferências e estornos |
| `src/lib/export/` | Geração da planilha .xlsx exportada |
| `src/lib/investments.ts` | Valor dos investimentos, distribuição, aporte médio e fluxo mensal |
| `src/lib/api.ts` | Gravação no banco de dados |
| `src/app/(auth)/` | Entrar (e-mail e senha ou Google), cadastro e recuperação de senha |
| `src/app/(app)/` | Telas do app (início, lançamentos, cartões, metas, contas, categorias, importação) |

## Limitações conhecidas

- Não há conexão automática com bancos (Open Finance). Os lançamentos são digitados ou importados de arquivos.
- Arquivos .xlsx ainda não são aceitos na importação (a exportação usa .xlsx). Salve o extrato como .xls ou CSV, ou exporte em OFX.
- Os formatos de CSV variam muito entre bancos. Quando as colunas não são reconhecidas, a tela de importação permite indicá-las manualmente.
- O app precisa de internet para funcionar.
- Quem recebe acesso às finanças de alguém ou a uma empresa vê e edita tudo: não há níveis de permissão.
- O perfil Empresa não emite nota fiscal nem boleto.

## Licença

Este repositório ainda não tem uma licença definida. Até que uma seja publicada, todos os direitos sobre o código ficam reservados ao autor. O código pode ser consultado, mas não está autorizada a cópia, a modificação nem a redistribuição.
