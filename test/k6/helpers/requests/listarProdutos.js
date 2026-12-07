import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000'

function listarProdutos(pagina, limite) {
    return http.get(`${baseUrl}/products?page=${pagina}&limit=${limite}`)
}

export default listarProdutos