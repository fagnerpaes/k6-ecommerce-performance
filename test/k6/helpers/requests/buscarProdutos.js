import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000'

function buscarProdutos(termo) {
    return http.get(`${baseUrl}/search/products?q=${termo}`)
}

export default buscarProdutos