import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000'

function criarPedido(token) {
    return http.post(
        `${baseUrl}/orders`,
        null,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    )
}

export default criarPedido