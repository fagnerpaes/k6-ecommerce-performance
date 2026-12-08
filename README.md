# Testes de Performance com k6 — API de eCommerce

Trabalho final da disciplina de Automação de Testes de Performance (PGATS).

Este repositório é um fork da [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api), disponibilizada pelo professor, e contém os testes de carga escritos com **k6** na pasta `test/k6`.

Os testes simulam a jornada de compra de um cliente: cadastro, login, consulta dos dados do usuário, listagem de produtos, adição ao carrinho e criação do pedido.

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

> A API guarda os dados apenas em memória: ao reiniciá-la, os usuários e pedidos criados pelos testes são apagados.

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

Por padrão os testes usam `http://localhost:3000`. Para apontar para outro endereço, use a variável de ambiente `BASE_URL`:

```bash
k6 run -e BASE_URL=http://outro-endereco:3000 test/k6/tests/modeloFechado.js
```

### 3. Gerar o relatório HTML (Web Dashboard)

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloFechado.html k6 run test/k6/tests/modeloFechado.js
```

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloAberto.html k6 run test/k6/tests/modeloAberto.js
```

Durante a execução, o dashboard pode ser acompanhado ao vivo em `http://localhost:5665`. Ao final, o relatório fica salvo em `test/k6/reports/`.

> Os comandos com `K6_WEB_DASHBOARD=...` acima usam a sintaxe do Git Bash/Linux/macOS. No PowerShell, defina as variáveis antes:
> ```powershell
> $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/modeloFechado.html"; k6 run test/k6/tests/modeloFechado.js
> ```

### 4. Modo de investigação (debug)

Para exibir no terminal o status e a mensagem de erro de cada pedido que falhar (`POST /orders`):

```bash
k6 run -e DEBUG=true test/k6/tests/modeloFechado.js
```

Sem a variável `DEBUG`, nenhum log é exibido.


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

A organização separa **código** (`tests/`, `helpers/`, `config/`, `fixtures/`) de **resultados** (`reports/`). Nos testes de carga média, a jornada do usuário fica em `helpers/` e cada arquivo em `tests/` define apenas o modelo de carga, de modo que os dois testes executam exatamente a mesma jornada. O teste de breakpoint reaproveita as mesmas funções de `helpers/requests/` para pressionar endpoints específicos.


## Conceitos aplicados

### 1. Ramp-up e Ramp-down (stages)

**Onde:** `test/k6/tests/modeloFechado.js`

```javascript
stages: [
  { duration: '10s', target: 10 },
  { duration: '20s', target: 10 },
  { duration: '10s', target: 0 },
],
```

Em vez de colocar todos os usuários de uma vez, a carga sobe aos poucos: nos primeiros 10 segundos vai de 0 a 10 usuários virtuais (**ramp-up**), fica 20 segundos com 10 usuários (carga constante) e, nos últimos 10 segundos, volta a 0 (**ramp-down**). Isso imita usuários reais chegando e saindo e ajuda a perceber a partir de quantos usuários a API começa a ter problemas.

### 2. Think Time (sleep)

**Onde:** `test/k6/helpers/jornadaCompra.js`, depois de cada request

```javascript
sleep(0.5)
```

Uma pessoa real não clica em tudo sem parar: ela lê a tela e pensa antes da próxima ação. O `sleep(0.5)` faz o usuário virtual esperar meio segundo entre uma etapa e outra da compra. Sem isso, cada usuário dispararia requisições o mais rápido possível, o que não representa um uso real.

### 3. Checks

**Onde:** `test/k6/helpers/jornadaCompra.js`, um por request

```javascript
check(resRegister, { '/post auth/register - O status deve ser 201': (r) => r.status === 201 })
check(resMe, { '/get auth/me - O email deve ser do usuario logado': (r) => r.json('user.email') === email })
```

Os checks validam se cada resposta veio como esperado (status correto ou conteúdo correto). Eles **não interrompem** o teste: apenas contam quantas validações passaram e quantas falharam, e o resultado aparece no resumo final.

### 4. Thresholds

**Onde:** `test/k6/config/thresholds.js` (importado pelos dois testes)

```javascript
const thresholds = {
  http_req_duration: ['avg<400'],
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
  get_products_duration: ['avg<400'],
  get_products_failed: ['rate<0.01'],
  post_orders_duration: ['avg<400'],
  post_orders_failed: ['rate<0.01'],
}
```

Os thresholds são os **critérios de aprovação** do teste. Usei os valores do SLO do trabalho: tempo médio de resposta abaixo de 400 ms e no máximo 1% de erros, tanto no geral quanto nos endpoints com métricas próprias. Também exijo que pelo menos 99% dos checks passem. Se algum limite for ultrapassado, o k6 marca o teste como reprovado. Os thresholds ficam num arquivo separado para que os dois testes usem os mesmos critérios.

### 5. Geração dinâmica de dados únicos

**Onde:** `test/k6/helpers/jornadaCompra.js`

```javascript
const email = `${nomeCliente.toLowerCase()}_${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}@pgats.com`
```

A API não aceita dois cadastros com o mesmo e-mail (responde 409). Para cada cadastro ser único, o e-mail é montado com:
- `exec.vu.idInTest`: o número do usuário virtual;
- `exec.vu.iterationInInstance`: o número da repetição daquele usuário;
- `Date.now()`: o horário atual em milissegundos.

Usar só o horário não bastaria: durante os testes, dois usuários virtuais geraram exatamente o mesmo `Date.now()` por começarem no mesmo milissegundo. A combinação dos três valores garante e-mails diferentes, inclusive entre execuções.

### 6. Reaproveitamento de dados de outra request

**Onde:** `test/k6/helpers/jornadaCompra.js`

```javascript
const token = resLogin.json('token')
let resMe = consultarUsuarioLogado(token)
```

```javascript
const produtos = resProducts.json('items')
const produtoId = produtos[Math.floor(Math.random() * produtos.length)].id
let resCart = adicionarItemCarrinho(produtoId, 1, token)
```

O **token** gerado no login é guardado e enviado nas requests seguintes que exigem autenticação (consultar usuário, carrinho e pedido). Da mesma forma, o **ID do produto** vem da resposta da listagem de produtos e é usado para adicionar o item ao carrinho.

### 7. Variáveis de ambiente

**Onde:** `test/k6/helpers/requests/*.js`

```javascript
const baseUrl = __ENV.BASE_URL || 'http://localhost:3000'
```

O endereço da API não fica fixo no código. O `__ENV.BASE_URL` lê uma variável de ambiente passada na execução (`-e BASE_URL=...`). Se nada for informado, usa `http://localhost:3000`. Assim, o mesmo teste pode rodar contra outro ambiente sem alterar o código.

Também uso a variável `DEBUG` para ligar, sem alterar o código, um log que mostra o status e a resposta de cada pedido com falha:

```javascript
if (__ENV.DEBUG === 'true' && resOrder.status !== 201) {
  console.log(`/post orders - status ${resOrder.status} - ${resOrder.body}`)
}
```


### 8. Massa de dados em arquivo externo com SharedArray (Data Driven Test)

**Onde:** `test/k6/fixtures/massaDeDados.json` e `test/k6/helpers/jornadaCompra.js`

```javascript
const clientes = new SharedArray('clientes', () => JSON.parse(open('../fixtures/massaDeDados.json')))
```

```javascript
const nomeCliente = clientes[Math.floor(Math.random() * clientes.length)].nome
```

Os nomes dos clientes vêm de um arquivo JSON, e a cada repetição um nome é sorteado para o cadastro. O `SharedArray` lê o arquivo **uma única vez** e compartilha os dados entre todos os usuários virtuais, economizando memória. Com um array comum, cada usuário virtual teria a própria cópia. Para mudar a massa de testes, basta editar o JSON, sem mexer no código.

### 9. Função setup

**Onde:** `test/k6/tests/modeloFechado.js` e `test/k6/tests/modeloAberto.js`

```javascript
export function setup() {
  let resProducts = listarProdutos(1, 10)
  return resProducts.json('totalPages')
}

export default function (data) {
  jornadaCompra(data)
}
```

O `setup()` roda **uma única vez**, antes de os usuários virtuais começarem. Ele consulta a API para descobrir quantas páginas de produtos existem e repassa esse valor (`data`) para todos os usuários, que o usam para sortear uma página. Assim o número de páginas não fica fixo no código.

### 10. Métricas customizadas

**Onde:** `test/k6/helpers/jornadaCompra.js`

```javascript
const postOrdersDuration = new Trend('post_orders_duration', true)
const postOrdersReqs = new Counter('post_orders_reqs')
const postOrdersFailed = new Rate('post_orders_failed')
const getProductsLastBodyLength = new Gauge('get_products_last_body_length')
```

```javascript
postOrdersDuration.add(resOrder.timings.duration)
postOrdersReqs.add(1)
postOrdersFailed.add(resOrder.status < 200 || resOrder.status >= 400)
```

As métricas padrão do k6 misturam todos os endpoints numa média só. As métricas customizadas medem **endpoints específicos**, no caso a listagem de produtos e a criação de pedidos. Usei os quatro tipos:
- **Trend**: tempo de resposta (média, mínimo, máximo, percentis);
- **Counter**: quantidade de requisições;
- **Rate**: percentual de requisições com erro;
- **Gauge**: último tamanho da resposta da listagem de produtos.

Foi por essas métricas que identifiquei que o `POST /orders` apresenta erros sob carga, algo que a média geral escondia.

### 11. Carga com modelo fechado (por usuários virtuais)

**Onde:** `test/k6/tests/modeloFechado.js`

No modelo fechado, a carga é definida pela **quantidade de usuários virtuais** (até 10, usando os `stages` do item 1). Cada usuário só começa uma nova jornada quando termina a anterior. Por isso, se a API ficar lenta, os usuários demoram mais e a quantidade de requisições por segundo diminui.

### 12. Carga com modelo aberto (por throughput)

**Onde:** `test/k6/tests/modeloAberto.js`

```javascript
scenarios: {
  modelo_aberto: {
    executor: 'constant-arrival-rate',
    rate: 2,
    timeUnit: '1s',
    duration: '30s',
    preAllocatedVUs: 10,
    maxVUs: 20,
  },
},
```

No modelo aberto, a carga é definida pela **taxa de chegada**: 2 novas jornadas iniciadas por segundo, durante 30 segundos, independentemente de as anteriores terem terminado. Se a API ficar lenta, a carga continua chegando no mesmo ritmo, e o k6 usa mais usuários virtuais (até 20) para manter a taxa. Isso representa melhor um site aberto ao público, onde os clientes chegam sem esperar os outros terminarem.

### 13. Modularização

**Onde:** toda a pasta `test/k6` (ver "Estrutura do projeto")

```javascript
// tests/modeloFechado.js
import jornadaCompra from '../helpers/jornadaCompra.js'
import listarProdutos from '../helpers/requests/listarProdutos.js'
import thresholds from '../config/thresholds.js'
```

O código foi dividido em partes com responsabilidades separadas:
- `helpers/requests/`: uma função por endpoint, que só monta e envia a requisição;
- `helpers/jornadaCompra.js`: a jornada de compra, que usa essas funções;
- `config/thresholds.js`: os critérios de aprovação;
- `tests/`: apenas a configuração de carga de cada modelo.

Dessa forma, os dois testes reaproveitam a mesma jornada sem duplicar código, e uma alteração em um endpoint é feita em um único lugar.


## Resultados e observações

Os relatórios HTML das execuções estão em `test/k6/reports/`. Abaixo, um resumo dos resultados com a API rodando localmente.

| Métrica | Modelo fechado | Modelo aberto | SLO |
|---|---|---|---|
| Iterações (jornadas completas) | 100 | 61 | — |
| Requisições por segundo (média) | ~14,5 | ~11 | — |
| Tempo médio geral (`http_req_duration`) | 27 ms | 26 ms | até 400 ms |
| Tempo médio `GET /products` | 61 ms | 58 ms | até 400 ms |
| Tempo médio `POST /orders` | 61 ms | 59 ms | até 400 ms |
| Erros `POST /orders` | **78%** | **82%** | até 1% |
| Checks aprovados | 87,0% | 86,3% | — |

A análise completa dos endpoints fora do SLO, com evidências, está em [test/k6/reports/RELATORIO-PERFORMANCE.md](test/k6/reports/RELATORIO-PERFORMANCE.md).


### Observações

- **Os testes foram reprovados nos thresholds de erro** (`http_req_failed`, `post_orders_failed` e `checks`). A reprovação foi causada pela API, não pelo script: todos os erros vieram do endpoint `POST /orders`.
- **O `POST /orders` falha sob carga.** Com 2 usuários virtuais (~4 requisições/s) ele respondeu 100% das vezes com sucesso. Com 10 usuários (~14 requisições/s), a maioria das respostas passou a ser **`503 – "Falha temporária ao processar a solicitação"`**. Por ser um erro 5xx (do servidor), por acontecer de forma intermitente com a mesma requisição e por não ocorrer com carga baixa, conclui-se que é uma **falha da aplicação sob carga**, e não uma requisição inválida enviada pelo teste.
- **O problema aparece nos dois modelos de carga**, o que reforça que é um comportamento da API.
- **O `GET /products` é o endpoint mais lento da jornada** (cerca de 60 ms, contra ~15 ms dos demais), mesmo com pouca carga. Nos níveis testados ele ainda ficou dentro do SLO.
- Os resultados variam um pouco entre execuções (a taxa de erro do `POST /orders` ficou entre 78% e 84% em execuções diferentes do modelo fechado). Por isso, as conclusões consideram a tendência observada, e não um único valor.

## Sobre a API testada

A API foi disponibilizada pelo professor e está documentada em [API.md](API.md) (README original do repositório [tiagotaq/ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api)).

- Swagger: [http://localhost:3000/api-docs](http://localhost:3000/api-docs) (com a API rodando)
- Endpoints exercitados pela jornada de compra:

| Método | Rota | Uso no teste |
|---|---|---|
| POST | `/auth/register` | Cadastro de cliente com dados únicos |
| POST | `/auth/login` | Login e obtenção do token |
| POST | `/cart/items` | Inclusão de produto no carrinho |
| POST | `/orders` | Finalização da compra |
| GET | `/auth/me` | Validação do usuário autenticado |
| GET | `/products` | Listagem de produtos (também usada no `setup`) |
| GET | `/search/products` | Busca de produtos (teste de breakpoint) |
| GET | `/orders` | Listagem de pedidos (teste de breakpoint) |
| GET | `/categories` | Endpoint de controle (teste de breakpoint) |

> A pasta `tests/` (no plural) contém os testes funcionais da API, escritos em Jest pelo professor (`npm test`). Os testes de performance deste trabalho estão em `test/k6/`.