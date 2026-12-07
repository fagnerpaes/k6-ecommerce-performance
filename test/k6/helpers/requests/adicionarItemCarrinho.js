import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000'

function adicionarItemCarrinho(produtoId, quantidade, token) {
    return http.post(
        `${baseUrl}/cart/items`,
        JSON.stringify({
            productId: produtoId,
            quantity: quantidade
        }),
        {
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            }
        }
    )
}

export default adicionarItemCarrinho