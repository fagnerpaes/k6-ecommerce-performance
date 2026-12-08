import { check } from 'k6';
import { Trend, Rate } from 'k6/metrics'
import realizarLogin from '../helpers/requests/realizarLogin.js'
import listarProdutos from '../helpers/requests/listarProdutos.js'
import buscarProdutos from '../helpers/requests/buscarProdutos.js'
import listarPedidos from '../helpers/requests/listarPedidos.js'
import listarCategorias from '../helpers/requests/listarCategorias.js'

const getProductsDuration = new Trend('get_products_duration', true)
const getProductsFailed = new Rate('get_products_failed')
const getSearchProductsDuration = new Trend('get_search_products_duration', true)
const getSearchProductsFailed = new Rate('get_search_products_failed')
const getOrdersDuration = new Trend('get_orders_duration', true)
const getOrdersFailed = new Rate('get_orders_failed')
const getCategoriesDuration = new Trend('get_categories_duration', true)
const getCategoriesFailed = new Rate('get_categories_failed')

const termosBusca = ['notebook', 'smartphone', 'monitor', 'headphone', 'keyboard']

export const options = {
  scenarios: {
    breakpoint: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 300,
      stages: [
        { duration: '20s', target: 5 },
        { duration: '30s', target: 5 },
        { duration: '20s', target: 15 },
        { duration: '30s', target: 15 },
        { duration: '20s', target: 30 },
        { duration: '30s', target: 30 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    get_products_duration: ['avg<400'],
    get_products_failed: ['rate<0.01'],
    get_search_products_duration: ['avg<400'],
    get_search_products_failed: ['rate<0.01'],
    get_orders_duration: ['avg<400'],
    get_orders_failed: ['rate<0.01'],
    get_categories_duration: ['avg<400'],
    get_categories_failed: ['rate<0.01'],
  },
};

export function setup() {
  let resLogin = realizarLogin('admin@ecommerce.local', '123456')
  return resLogin.json('token')
}

export default function (data) {
  // Get Products
  let resProducts = listarProdutos(Math.floor(Math.random() * 500) + 1, 10)
  check(resProducts, { '/get products - O status deve ser 200': (r) => r.status === 200 })
  getProductsDuration.add(resProducts.timings.duration)
  getProductsFailed.add(resProducts.status < 200 || resProducts.status >= 400)

  // Get Search Products
  const termo = termosBusca[Math.floor(Math.random() * termosBusca.length)]
  let resSearch = buscarProdutos(termo)
  check(resSearch, { '/get search/products - O status deve ser 200': (r) => r.status === 200 })
  getSearchProductsDuration.add(resSearch.timings.duration)
  getSearchProductsFailed.add(resSearch.status < 200 || resSearch.status >= 400)

  // Get Orders
  let resOrders = listarPedidos(data)
  check(resOrders, { '/get orders - O status deve ser 200': (r) => r.status === 200 })
  getOrdersDuration.add(resOrders.timings.duration)
  getOrdersFailed.add(resOrders.status < 200 || resOrders.status >= 400)

  // Get Categories (controle)
  let resCategories = listarCategorias()
  check(resCategories, { '/get categories - O status deve ser 200': (r) => r.status === 200 })
  getCategoriesDuration.add(resCategories.timings.duration)
  getCategoriesFailed.add(resCategories.status < 200 || resCategories.status >= 400)
}