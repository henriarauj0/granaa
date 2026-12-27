# Perfil Empresa

Aprovado em 27/12/2026. Uso: só o dono ou os donos da empresa, todos vendo tudo.

## Para quê

O mesmo login alterna entre as finanças pessoais e as da empresa. A empresa controla fornecedores, funcionários, contas a pagar e a receber e o que saiu no crédito ou da conta, num visual em que o preto predomina.

## O que faz

- **Troca de perfil** no topo do Início. Cada empresa tem contas, cartões, categorias e lançamentos próprios.
- **Início da empresa**: total que saiu no mês, dividido em fornecedores, funcionários, impostos, sócios e outros custos; crédito ou conta; a pagar e a receber; vencimentos.
- **A pagar e a receber**: conta com vencimento e situação (em aberto, vencida, paga). Pagar cria o lançamento; apagar o lançamento reabre a conta.
- **Fornecedores**: cadastro, total gasto, em aberto e histórico.
- **Equipe**: funcionário com salário, encargos e benefícios informados por quem usa. Um botão gera as contas a pagar do mês, sem repetir.
- **Pró-labore**: um registro cria a saída na empresa e a entrada nas finanças pessoais.
- **Donos**: quem criou a empresa convida e tira outros donos, por link.

## O que não faz

Não calcula folha, INSS ou FGTS, não emite nota fiscal nem boleto, não tem níveis de acesso. O atalho do Apple Pay continua lançando só nas finanças pessoais.

## Caminhos considerados

1. **Etiqueta "empresa" nos lançamentos.** Simples, mas quem recebesse acesso à empresa veria os gastos pessoais.
2. **Coluna `company_id` em todas as tabelas.** Separa, mas obriga a refazer chaves, índices, regras e todas as consultas.
3. **Espaços (escolhido).** A tabela `ledgers` tem um registro por conjunto de finanças. O pessoal usa o id do usuário; a empresa, um id novo. As tabelas continuam com `user_id`, que passa a apontar para o espaço. As regras de acesso, as chaves compostas e as telas atuais valem para a empresa sem mudança.

## Visual

Fundo preto, blocos em grafite, números brancos e detalhes em prata, sempre escuro. Verde e vermelho só para entradas, saídas e atrasos.
