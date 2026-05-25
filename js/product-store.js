/** In-memory product list synced from Firestore */
let products = [];
let productsReady = false;
let productsError = null;

export function setProducts(list) {
  products = list;
  productsReady = true;
  productsError = null;
}

export function setProductsError(err) {
  productsError = err;
  productsReady = true;
}

export function getProducts() {
  return products;
}

export function isProductsReady() {
  return productsReady;
}

export function getProductsError() {
  return productsError;
}
