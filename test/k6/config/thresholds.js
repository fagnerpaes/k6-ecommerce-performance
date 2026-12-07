const thresholds = {
  http_req_duration: ['avg<400'],
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
  get_products_duration: ['avg<400'],
  get_products_failed: ['rate<0.01'],
  post_orders_duration: ['avg<400'],
  post_orders_failed: ['rate<0.01'],
}

export default thresholds