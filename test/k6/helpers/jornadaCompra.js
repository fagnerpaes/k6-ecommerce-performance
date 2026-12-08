import { sleep, check } from 'k6';
import exec from 'k6/execution';
import { SharedArray } from 'k6/data';
import { Trend, Counter, Rate, Gauge } from 'k6/metrics'
import registrarUsuario from './requests/registrarUsuario.js'
import realizarLogin from './requests/realizarLogin.js'
import consultarUsuarioLogado from './requests/consultarUsuarioLogado.js'
import listarProdutos from './requests/listarProdutos.js'
import adicionarItemCarrinho from './requests/adicionarItemCarrinho.js'
import criarPedido from './requests/criarPedido.js'

const getProductsDuration = new Trend('get_products_duration', true)
const getProductsReqs = new Counter('get_products_reqs')
const getProductsFailed = new Rate('get_products_failed')
const getProductsLastBodyLength = new Gauge('get_products_last_body_length')

const postOrdersDuration = new Trend('post_orders_duration', true)
const postOrdersReqs = new Counter('post_orders_reqs')
const postOrdersFailed = new Rate('post_orders_failed')

const clientes = new SharedArray('clientes', () => JSON.parse(open('../fixtures/massaDeDados.json')))

function jornadaCompra(totalPaginas) {
  const nomeCliente = clientes[Math.floor(Math.random() * clientes.length)].nome
  const email = `${nomeCliente.toLowerCase()}_${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}@pgats.com`
  const senha = '123456'

  let resRegister = registrarUsuario(nomeCliente, email, senha)
  check(resRegister, { '/post auth/register - O status deve ser 201': (r) => r.status === 201 })
  sleep(0.5)

  let resLogin = realizarLogin(email, senha)
  check(resLogin, { '/post auth/login - O status deve ser 200': (r) => r.status === 200 })
  sleep(0.5)

  const token = resLogin.json('token')

  let resMe = consultarUsuarioLogado(token)
  check(resMe, { '/get auth/me - O email deve ser do usuario logado': (r) => r.json('user.email') === email })
  sleep(0.5)

  const pagina = Math.floor(Math.random() * totalPaginas) + 1
  let resProducts = listarProdutos(pagina, 10)
  check(resProducts, { '/get products - O status deve ser 200': (r) => r.status === 200 })
  sleep(0.5)
  getProductsDuration.add(resProducts.timings.duration)
  getProductsReqs.add(1)
  getProductsFailed.add(resProducts.status < 200 || resProducts.status >= 400)
  getProductsLastBodyLength.add(resProducts.body.length)

  const produtos = resProducts.json('items')
  const produtoId = produtos[Math.floor(Math.random() * produtos.length)].id

  let resCart = adicionarItemCarrinho(produtoId, 1, token)
  check(resCart, { '/post cart/items - O status deve ser 201': (r) => r.status === 201 })
  sleep(0.5)

  let resOrder = criarPedido(token)
  check(resOrder, { '/post orders - O status deve ser 201': (r) => r.status === 201 })
  if (__ENV.DEBUG === 'true' && resOrder.status !== 201) {
    console.log(`/post orders - status ${resOrder.status} - ${resOrder.body}`)
  }
  sleep(0.5)
  postOrdersDuration.add(resOrder.timings.duration)
  postOrdersReqs.add(1)
  postOrdersFailed.add(resOrder.status < 200 || resOrder.status >= 400)
}

export default jornadaCompra