// Calls the partner application's REST API from the backend.
// The partner list endpoint must return a JSON array of products
// (or an object with a "products" array), each with at least "id", "name" and "price".

const PARTNER_API_URL = process.env.PARTNER_API_URL || '';
const TIMEOUT_MS = Number(process.env.PARTNER_TIMEOUT_MS || 45000);
const CACHE_MS = Number(process.env.PARTNER_CACHE_MS || 30000);

let cache = null; // { at, products }

function normalize(p) {
  return {
    id: p.id,
    name: String(p.name ?? p.title ?? "Unnamed product"),
    description: p.description ?? null,
    author: p.author ?? null,
    price: Number(p.price ?? 0),
    category: p.category ?? null,
    quantity: p.quantity ?? p.stock ?? null
  };
}

async function fetchPartnerProducts() {
  if (!PARTNER_API_URL) {
    return { available: false, source: null, error: 'PARTNER_API_URL is not configured', products: [] };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(PARTNER_API_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Partner API answered with HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : Array.isArray(data.products) ? data.products : null;
    if (!list) throw new Error('Partner API did not return a list of products');
    const products = list.map(normalize);
    cache = { at: Date.now(), products };
    return { available: true, source: PARTNER_API_URL, fetchedAt: new Date().toISOString(), products };
  } catch (err) {
    const error = err.name === 'AbortError' ? `Partner API did not answer within ${TIMEOUT_MS / 1000} s` : err.message;
    // If we fetched the partner products recently, show those instead of nothing.
    if (cache && Date.now() - cache.at < CACHE_MS * 20) {
      return { available: false, stale: true, source: PARTNER_API_URL, fetchedAt: new Date(cache.at).toISOString(), error, products: cache.products };
    }
    return { available: false, source: PARTNER_API_URL, error, products: [] };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetchPartnerProducts };
