import jornadaCompra from '../helpers/jornadaCompra.js'
import listarProdutos from '../helpers/requests/listarProdutos.js'
import thresholds from '../config/thresholds.js'

export const options = {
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
  thresholds: thresholds,
};

export function setup() {
  let resProducts = listarProdutos(1, 10)
  return resProducts.json('totalPages')
}

export default function (data) {
  jornadaCompra(data)
}