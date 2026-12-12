# Testes de Performance com k6 — API de eCommerce

Trabalho final da disciplina de Automação de Testes de Performance (PGATS).

Este repositório é um fork da [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api), disponibilizada pelo professor, e contém os testes de carga escritos com **k6** na pasta `test/k6`.

Os testes simulam a jornada de compra de um cliente: cadastro, login, consulta dos dados do usuário, listagem de produtos, adição ao carrinho e criação do pedido.
> Desenvolvido com apoio de IA como tutor (explicações e revisão - aula 6); código, execuções e análises realizados por mim.

## Pré-requisitos

- [Node.js](https://nodejs.org/) 18 ou superior (para subir a API)
- [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (testado na versão 2.4.0)

## Como executar

### 1. Subir a API

Na raiz do projeto:

```bash
npm install
npm start
```

A API sobe em `http://localhost:3000`. Mantenha este terminal aberto durante os testes.

### 2. Executar os testes

Em um **segundo terminal**, na raiz do projeto:

**Modelo fechado** (carga por quantidade de usuários virtuais, com ramp-up e ramp-down):

```bash
k6 run test/k6/tests/modeloFechado.js
```

**Modelo aberto** (carga por taxa de iterações por segundo):

```bash
k6 run test/k6/tests/modeloAberto.js
```

**Breakpoint** (carga em degraus para encontrar os endpoints que degradam; duração de ~2min40s):

```bash
k6 run test/k6/tests/breakpointEndpoints.js
```
> > Este é o teste usado no **bônus**: ele foi feito para ultrapassar os limites da API, então é esperado que termine com thresholds reprovados.

### 3. Gerar o relatório HTML (Web Dashboard)

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloFechado.html k6 run test/k6/tests/modeloFechado.js
```

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloAberto.html k6 run test/k6/tests/modeloAberto.js
```

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/breakpointEndpoints.html k6 run test/k6/tests/breakpointEndpoints.js
```

Os relatórios ficam salvos em test/k6/reports/.

## Estrutura do projeto

```
test/k6/
├── tests/                         # Scripts executados com "k6 run"
│   ├── modeloFechado.js           # Carga média por quantidade de usuários (ramp-up/ramp-down)
│   ├── modeloAberto.js            # Carga média por taxa de iterações por segundo
│   └── breakpointEndpoints.js     # Teste de ponto crítico: carga em degraus por endpoint
├── helpers/
│   ├── jornadaCompra.js           # Jornada do cliente: checks, think time e métricas
│   └── requests/                  # Uma função por endpoint da API
│       ├── registrarUsuario.js
│       ├── realizarLogin.js
│       ├── consultarUsuarioLogado.js
│       ├── listarProdutos.js
│       ├── adicionarItemCarrinho.js
│       ├── criarPedido.js
│       ├── buscarProdutos.js
│       ├── listarPedidos.js
│       └── listarCategorias.js
├── config/
│   └── thresholds.js              # Critérios de aprovação (SLOs) dos testes de carga média
├── fixtures/
│   └── massaDeDados.json          # Massa de dados (nomes de clientes)
└── reports/                       # Resultados das execuções
    ├── modeloFechado.html         # Web Dashboard — modelo fechado
    ├── modeloAberto.html          # Web Dashboard — modelo aberto
    ├── breakpointEndpoints.html   # Web Dashboard — breakpoint
    ├── RELATORIO-PERFORMANCE.md   # Análise dos endpoints fora do SLO
    └── evidence/                  # Prints usados no relatório
```

## Conceitos aplicados

| # | Conceito | Onde | Explicação |
|---|---|---|---|
| 1 | Ramp-up e Ramp-down | `tests/modeloFechado.js` (`stages`) | A carga sobe de 0 a 10 usuários em 10s (ramp-up), fica 20s com 10 usuários e desce a 0 em 10s (ramp-down). |
| 2 | Think Time | `helpers/jornadaCompra.js` (`sleep(0.5)`) | Pausa de 0,5s entre as etapas da jornada, simulando o tempo que um usuário real leva entre uma ação e outra. |
| 3 | Checks | `helpers/jornadaCompra.js` (`check`) | Validam o status (ou o conteúdo) de cada resposta. Não interrompem o teste, só contabilizam acertos e falhas. |
| 4 | Thresholds | `config/thresholds.js` | Critérios de aprovação com o SLO do trabalho: média abaixo de 400 ms e até 1% de erros (geral e por endpoint), e pelo menos 99% dos checks aprovados. |
| 5 | Dados únicos | `helpers/jornadaCompra.js` (`email`) | O e-mail combina o número do VU, a iteração e o timestamp. Só o timestamp não bastaria: dois VUs podem gerar o mesmo milissegundo, e a API recusa e-mail repetido (409). |
| 6 | Reaproveitamento de dados | `helpers/jornadaCompra.js` (`token`, `produtoId`) | O token do login é usado nas requests autenticadas, e o ID do produto vem da resposta da listagem e é usado no carrinho. |
| 7 | Variáveis de ambiente | `helpers/requests/*.js` (`__ENV.BASE_URL`) | O endereço da API vem de `-e BASE_URL=...`; sem a variável, usa `http://localhost:3000`. |
| 8 | SharedArray (Data Driven) | `fixtures/massaDeDados.json` + `helpers/jornadaCompra.js` | Os nomes dos clientes vêm de um JSON e são sorteados a cada cadastro. O SharedArray lê o arquivo uma única vez e compartilha os dados entre todos os VUs. |
| 9 | Função setup | `tests/modeloFechado.js` e `tests/modeloAberto.js` | Roda uma vez antes do teste, consulta o total de páginas de produtos e repassa o valor para todos os VUs sortearem uma página. |
| 10 | Métricas customizadas | `helpers/jornadaCompra.js` (Trend, Counter, Rate, Gauge) | Medem `GET /products` e `POST /orders` separadamente. Foi com elas que identifiquei os erros do `POST /orders`, escondidos na média geral. |
| 11 | Modelo fechado | `tests/modeloFechado.js` | Carga definida pela quantidade de usuários (até 10); cada um só começa uma nova jornada quando termina a anterior. |
| 12 | Modelo aberto | `tests/modeloAberto.js` (`constant-arrival-rate`) | 2 jornadas iniciadas por segundo durante 30s, independentemente de as anteriores terem terminado. |
| 13 | Modularização | toda a pasta `test/k6` | Requests em `helpers/requests/` (uma função por endpoint), jornada em `helpers/jornadaCompra.js`, thresholds em `config/` e, em `tests/`, só a configuração de carga. Os dois testes reaproveitam a mesma jornada. |

## Resultados

Os testes foram reprovados nos thresholds de erro por causa do `POST /orders`, que passa a responder **503** sob carga. O teste de breakpoint encontrou outros três endpoints fora do SLO (`GET /orders`, `GET /products` e `GET /search/products`).

A análise completa, com evidências, está em [test/k6/reports/RELATORIO-PERFORMANCE.md](test/k6/reports/RELATORIO-PERFORMANCE.md). Os relatórios HTML de cada execução estão em `test/k6/reports/`.

### Observações

- Os testes foram reprovados nos thresholds de erro por causa do `POST /orders`, que passa a responder **503** sob carga (com 2 VUs não houve erro). É uma falha da API, não do script.
- O `GET /products` é o endpoint mais lento da jornada (~60 ms), mas ficou dentro do SLO nessas cargas.