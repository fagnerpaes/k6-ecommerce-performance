# Relatório de Testes de Performance - E-commerce Performance Lab API
> **Entregável bônus - Desafio de Testes de Performance com K6 (PGATS).**
> Este documento apresenta os endpoints da API de eCommerce que ultrapassaram o SLO (latência média > 400 ms e/ou taxa de erros > 1%), com a request realizada, as métricas obtidas e as evidências de cada um (seção 4).

**Responsável:** Fagner Paes
**Data das execuções:** 07 e 08/12/2026
**Ferramenta:** k6 v2.4.0

## 1. Resumo executivo

Foram executados testes de carga e de ponto crítico (*breakpoint*) na API de eCommerce para verificar se ela atende ao SLO definido: **latência média de até 400 ms** e **até 1% de erros**.

**Resultado: 4 endpoints não atendem ao SLO quando a carga aumenta.**

- **`POST /orders`** (finalizar compra) e **`GET /orders`** (listar pedidos) passam a **retornar erros**: 78% a 82% e 33%, respectivamente.
- **`GET /products`** (listar produtos) e **`GET /search/products`** (buscar produtos) ficam **lentos**, com média de 1,01 s e 1,3 s.

O fluxo de compra é o mais afetado: com apenas 10 usuários simultâneos, cerca de 8 em cada 10 tentativas de finalizar a compra falham.

## 2. Ambiente e critérios

| Item | Valor |
|---|---|
| API | E-commerce Performance Lab API (Node.js, dados em memória) |
| Execução | Local: API e k6 na mesma máquina |
| Máquina | Windows 11 Home - Intel Core i7 256v e 16GB de memória RAM |
| Endereço | `http://localhost:3000` |
| Ferramenta | k6 v2.4.0 |

**SLO (valores esperados para todos os endpoints):**

| Critério | Limite | Métrica no k6 |
|---|---|---|
| Latência média | até 400 ms | `avg` das métricas `*_duration` |
| Taxa de erros | até 1% | `rate` das métricas `*_failed` |

Esses limites foram configurados como **thresholds** nos testes: quando um deles é ultrapassado, o k6 marca o resultado com ✗.

## 3. Metodologia

Os testes seguiram a sequência recomendada: primeiro uma **carga média**, simulando o uso esperado, e depois um teste de **ponto crítico (breakpoint)**, aumentando a carga em degraus para descobrir onde cada endpoint passa a falhar.

| Teste | Tipo | Carga | O que exercita | Script |
|---|---|---|---|---|
| Modelo fechado | Carga média | Até 10 usuários virtuais (ramp-up 10s, platô 20s, ramp-down 10s) | Jornada de compra completa, com *think time* de 0,5 s entre as etapas | `tests/modeloFechado.js` |
| Modelo aberto | Carga média | 2 jornadas iniciadas por segundo, durante 30 s | Jornada de compra completa | `tests/modeloAberto.js` |
| Breakpoint | Ponto crítico | Degraus de 5 → 15 → 30 iterações/s (~20 → ~60 → ~120 req/s) | `GET /products`, `GET /search/products`, `GET /orders` e `GET /categories` (controle) | `tests/breakpointEndpoints.js` |

**Jornada de compra:** cadastro de cliente com dados únicos → login → consulta do usuário logado → listagem de produtos → inclusão no carrinho → finalização do pedido.

**Medição por endpoint:** as métricas padrão do k6 calculam uma média de todos os endpoints juntos, o que pode esconder um endpoint problemático. Por isso, cada endpoint analisado tem métricas próprias de duração (`Trend`) e de taxa de erro (`Rate`).

**Endpoint de controle:** o `GET /categories` foi incluído no breakpoint como referência. Se ele se mantiver rápido sob a mesma carga, fica demonstrado que os problemas não são da máquina de teste.


## 4. Achados

Todos os achados abaixo ultrapassam o SLO definido para a API: **latência média de até 400 ms** e **até 1% de erros**.

| # | Endpoint | Problema | Valor obtido | SLO |
|---|---|---|---|---|
| 1 | `POST /orders` | Erros | 78% (fechado) / 82% (aberto) | até 1% |
| 2 | `GET /orders` | Erros | 33,3% | até 1% |
| 3 | `GET /products` | Latência | média de 1,01 s | até 400 ms |
| 4 | `GET /search/products` | Latência | média de 1,3 s | até 400 ms |

---

### Achado 1 - `POST /orders`: erros 503 sob carga

**Request realizada** (`test/k6/helpers/requests/criarPedido.js`):

```javascript
http.post(
    `${baseUrl}/orders`,
    null,
    {
        headers: {
            Authorization: `Bearer ${token}`
        }
    }
)
```

A request finaliza a compra de um usuário autenticado, com um produto válido previamente adicionado ao carrinho.

**Esperado × obtido:**

| Métrica | Modelo fechado (até 10 VUs) | Modelo aberto (2 it/s) | SLO |
|---|---|---|---|
| `post_orders_failed` | **78,0%** | **82,0%** | até 1% |
| `post_orders_duration` (média) | 61 ms | 59 ms | até 400 ms |

**Evidências:**

![Summary do modelo fechado](evidence/05-fechado-summary-post-orders.png)
*Modelo fechado: `post_orders_failed` = 78,0%*

![Summary do modelo aberto](evidence/06-aberto-summary-post-orders.png)
*Modelo aberto: `post_orders_failed` = 82,0%*

![Log das respostas com erro](evidence/07-fechado-log-503.png)
*Resposta da API nos pedidos com falha: `503 – {"error":"Falha temporária ao processar a solicitação"}`*

**Análise - por que é um erro da aplicação, e não do teste:**
1. O status retornado é **503 (Service Unavailable)**, um erro da família 5xx, que indica falha do servidor.
2. A mensagem da própria API fala em **"falha temporária"**, e não aponta problema nos dados enviados. Erros causados pelo teste teriam outras respostas: `400 – Carrinho vazio`, `401 – não autenticado` ou `409 – Estoque insuficiente`.
3. **A mesma request funciona com carga baixa:** com 2 usuários virtuais (~4 req/s), 100% dos pedidos foram criados com sucesso.
4. **Mesmo sob carga, parte dos pedidos é criada** (22% no fechado, 18% no aberto) com exatamente a mesma request: o comportamento é intermitente.
5. **O problema aparece nos dois modelos de carga**, o que descarta um efeito do modo de testar.

**Como reproduzir:**

```bash
k6 run -e DEBUG=true test/k6/tests/modeloFechado.js
```

---

### Achado 2 - `GET /orders`: erros sob carga

**Request realizada** (`test/k6/helpers/requests/listarPedidos.js`):

```javascript
http.get(
    `${baseUrl}/orders`,
    {
        headers: {
            Authorization: `Bearer ${token}`
        }
    }
)
```

Lista os pedidos do usuário autenticado (token do usuário admin, obtido no `setup()`).

**Esperado × obtido:**

| Métrica | Valor | SLO |
|---|---|---|
| `get_orders_failed` | **33,31%** | até 1% |
| `get_orders_duration` (média) | 60,73 ms | até 400 ms |

**Evidências:** ver prints do [teste de breakpoint](#evidências-do-teste-de-breakpoint).

**Análise:** o endpoint **responde rápido, mas falha** em 1 de cada 3 requisições. É uma request de leitura simples, com token válido e sem parâmetros: não há dado do teste que possa ser inválido. Os erros só aparecem conforme a carga aumenta (print 02), indicando instabilidade da aplicação sob carga.

---

### Achado 3 - `GET /products`: lentidão sob carga

**Request realizada** (`test/k6/helpers/requests/listarProdutos.js`):

```javascript
http.get(`${baseUrl}/products?page=${pagina}&limit=${limite}`)
```

**Esperado × obtido:**

| Métrica | Valor | SLO |
|---|---|---|
| `get_products_duration` (média) | **1,01 s** | até 400 ms |
| `get_products_duration` (mediana) | 801 ms | - |
| `get_products_failed` | 0% | até 1% |

**Análise:** o endpoint **não falha, mas fica lento**. Com carga baixa ele responde em ~60 ms (já sendo o mais lento da jornada de compra nos testes de carga média). Conforme a carga sobe, o tempo de resposta cresce de forma **gradual**: passa por ~200 ms e ~800 ms até chegar a ~2,5 s no último degrau. Como as respostas continuam com status 200, os checks passam; a lentidão só é detectada pela métrica `get_products_duration` e pelo threshold de latência.

---

### Achado 4 - `GET /search/products`: lentidão sob carga

**Request realizada** (`test/k6/helpers/requests/buscarProdutos.js`):

```javascript
http.get(`${baseUrl}/search/products?q=${termo}`)
```

O termo de busca é sorteado entre `notebook`, `smartphone`, `monitor`, `headphone` e `keyboard`.

**Esperado × obtido:**

| Métrica | Valor | SLO |
|---|---|---|
| `get_search_products_duration` (média) | **1,3 s** | até 400 ms |
| `get_search_products_duration` (mediana) | 2 s | - |
| `get_search_products_failed` | 0% | até 1% |

**Análise:** diferente do `GET /products`, a degradação da busca é **abrupta**: o endpoint responde rápido (~50 ms) com carga baixa e, a partir de um certo nível de carga, **salta** para ~2 s. A mediana de 2 s indica que **mais da metade** das buscas do teste levou cerca de 2 segundos.

---

### Endpoint de controle - `GET /categories`

Para descartar a hipótese de que a lentidão e os erros foram causados pela máquina que executou o teste, o `GET /categories` foi executado **na mesma iteração e sob a mesma carga** que os endpoints acima.

| Métrica | Valor | SLO |
|---|---|---|
| `get_categories_duration` (média) | **891 µs** (menos de 1 ms) | até 400 ms |
| `get_categories_failed` | **0%** | até 1% |

Ele se manteve rápido e sem erros durante todo o teste, inclusive no pico. Logo, os problemas encontrados são **específicos de cada endpoint**, e não do ambiente de teste.

---

### Evidências do teste de breakpoint

![Request Duration](evidence/01-breakpoint-request-duration.png)
*Tempo de resposta ao longo do teste: aumenta em degraus, acompanhando a carga (~2 s a ~2,5 s no pico).*

![Request Failed](evidence/02-breakpoint-request-failed.png)
*Taxa de erros ao longo do teste: começa a subir junto com o aumento de carga.*

![Summary do breakpoint](evidence/03-breakpoint-summary.png)
*Valores agregados de todas as métricas por endpoint.*

![Thresholds do breakpoint](evidence/04-breakpoint-thresholds.png)
*Thresholds: ✗ em `get_orders_failed`, `get_products_duration` e `get_search_products_duration`; ✓ no controle `get_categories_*`.*

**Como reproduzir:**

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/breakpointEndpoints.html k6 run test/k6/tests/breakpointEndpoints.js
```

## 5. Limitações

- **API e k6 na mesma máquina:** em um ambiente real, o gerador de carga deve rodar em uma máquina separada. O endpoint de controle (`GET /categories`, < 1 ms durante todo o teste) indica que a máquina não foi o gargalo.
- **Ambiente local e dados em memória:** os números absolutos podem ser diferentes em um ambiente com banco de dados, rede e infraestrutura reais. A **tendência** (degradação com o aumento da carga) é o resultado principal.
- **Variação entre execuções:** a taxa de erro do `POST /orders` variou entre 78% e 84% em execuções diferentes do mesmo teste. As conclusões consideram a tendência, e não um valor isolado.
- **Iterações descartadas no breakpoint:** 84 iterações (cerca de 3,6%) não foram iniciadas (`dropped_iterations`). O teste começa com 50 usuários virtuais pré-alocados e precisou criar outros durante a execução (chegou a 132). Isso deixou a carga real um pouco abaixo da planejada, o que **não invalida** os achados: mesmo com carga ligeiramente menor, os limites foram ultrapassados. Em novas execuções, recomenda-se aumentar o `preAllocatedVUs`.
- **Médias de todo o teste:** no breakpoint, as médias incluem os degraus de carga baixa, em que os endpoints ainda respondiam bem. Nos degraus mais altos, os tempos foram maiores que a média apresentada (ver print 01).

## 6. Recomendações

| Prioridade | Endpoint | Recomendação |
|---|---|---|
| Alta | `POST /orders` | Investigar a causa dos erros 503 sob carga com o time de desenvolvimento, com apoio de logs e de ferramenta de monitoramento (APM). É a etapa que gera receita: cada falha é uma venda perdida. |
| Alta | `GET /orders` | Investigar os erros sob carga com a mesma abordagem do item anterior. |
| Média | `GET /products` | Analisar a consulta e a paginação; avaliar o uso de cache para listagens muito acessadas. |
| Média | `GET /search/products` | Analisar o ponto em que a busca degrada de forma abrupta; avaliar cache e otimização da busca. |
| - | Todos | Após as correções, **reexecutar os mesmos testes** (comandos na seção de anexos) para comparar o antes e o depois. |

## 7. Anexos

| Arquivo | Visualizar online | Conteúdo |
|---|---|---|
| [modeloFechado.html](modeloFechado.html) | [abrir](https://fagnerpaes.github.io/k6-ecommerce-performance/test/k6/reports/modeloFechado.html) | Web dashboard do teste de carga — modelo fechado |
| [modeloAberto.html](modeloAberto.html) | [abrir](https://fagnerpaes.github.io/k6-ecommerce-performance/test/k6/reports/modeloAberto.html) | Web dashboard do teste de carga — modelo aberto |
| [breakpointEndpoints.html](breakpointEndpoints.html) | [abrir](https://fagnerpaes.github.io/k6-ecommerce-performance/test/k6/reports/breakpointEndpoints.html) | Web dashboard do teste de breakpoint |
| [evidence/](evidence/) | — | Prints utilizados neste relatório |

> Os arquivos HTML são relatórios completos e interativos: Use o link 'abrir' para ver o relatório interativo no navegador.

**Comandos para reproduzir** (na raiz do projeto, com a API rodando):

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloFechado.html k6 run test/k6/tests/modeloFechado.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/modeloAberto.html k6 run test/k6/tests/modeloAberto.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/breakpointEndpoints.html k6 run test/k6/tests/breakpointEndpoints.js
```