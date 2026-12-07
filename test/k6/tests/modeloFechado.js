import jornadaCompra from '../helpers/jornadaCompra.js'
import listarProdutos from '../helpers/requests/listarProdutos.js'
import thresholds from '../config/thresholds.js'

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: thresholds,
};

export function setup() {
  let resProducts = listarProdutos(1, 10)
  return resProducts.json('totalPages')
}

export default function (data) {
  jornadaCompra(data)
}