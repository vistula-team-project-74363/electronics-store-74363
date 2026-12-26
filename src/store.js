// Product storage.
// If SUPABASE_URL and SUPABASE_KEY are set, products are stored in the Supabase
// (PostgreSQL) table "products" through its REST API.
// Otherwise an in-memory store is used, which is handy for running locally.

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const TABLE = process.env.SUPABASE_TABLE || 'products';

const FIELDS = ['name', 'description', 'price', 'category', 'quantity'];

class ValidationError extends Error {}

// Checks and cleans the JSON body of a create/update request.
function validate(body, partial = false) {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be a JSON object');
  const out = {};
  for (const key of FIELDS) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (!partial || out.name !== undefined) {
    if (typeof out.name !== 'string' || !out.name.trim()) throw new ValidationError('"name" is required');
    out.name = out.name.trim();
  }
  if (!partial || out.price !== undefined) {
    const price = Number(out.price);
    if (!Number.isFinite(price) || price < 0) throw new ValidationError('"price" must be a number >= 0');
    out.price = Math.round(price * 100) / 100;
  }
  if (out.quantity !== undefined && out.quantity !== null && out.quantity !== '') {
    const quantity = Number(out.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) throw new ValidationError('"quantity" must be a whole number >= 0');
    out.quantity = quantity;
  } else if (!partial) {
    out.quantity = 0;
  }
  for (const key of ['description', 'category']) {
    if (out[key] !== undefined) out[key] = out[key] === null ? null : String(out[key]).trim();
  }
  return out;
}

// ---------- In-memory store ----------
function memoryStore() {
  let nextId = 4;
  const now = () => new Date().toISOString();
  const rows = [
    { id: 1, name: 'Wireless Mouse', description: 'Silent 2.4 GHz mouse with USB receiver', price: 79.99, category: 'Accessories', quantity: 25, created_at: now() },
    { id: 2, name: 'USB-C Hub 7-in-1', description: 'HDMI 4K, 3x USB-A, SD card, 100 W charging', price: 149.0, category: 'Accessories', quantity: 12, created_at: now() },
    { id: 3, name: 'Mechanical Keyboard', description: 'Full-size keyboard with brown switches', price: 289.5, category: 'Keyboards', quantity: 8, created_at: now() }
  ];
  return {
    kind: 'memory',
    async list() { return rows.slice().sort((a, b) => a.id - b.id); },
    async get(id) { return rows.find(r => r.id === id) || null; },
    async create(data) { const row = { id: nextId++, description: null, category: null, ...data, created_at: now() }; rows.push(row); return row; },
    async update(id, data) { const row = rows.find(r => r.id === id); if (!row) return null; Object.assign(row, data); return row; },
    async remove(id) { const i = rows.findIndex(r => r.id === id); if (i < 0) return false; rows.splice(i, 1); return true; }
  };
}

// ---------- Supabase store ----------
function supabaseStore() {
  const base = `${SUPABASE_URL}/rest/v1/${TABLE}`;
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };
  async function call(url, options = {}) {
    const res = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
    const text = await res.text();
    if (!res.ok) throw new Error(`Database error ${res.status}: ${text}`);
    return text ? JSON.parse(text) : null;
  }
  const select = 'select=id,name,description,price,category,quantity,created_at';
  return {
    kind: 'supabase',
    async list() { return call(`${base}?${select}&order=id.asc`); },
    async get(id) { const r = await call(`${base}?${select}&id=eq.${id}`); return r[0] || null; },
    async create(data) { const r = await call(`${base}?${select}`, { method: 'POST', body: JSON.stringify(data) }); return r[0]; },
    async update(id, data) { const r = await call(`${base}?${select}&id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(data) }); return r[0] || null; },
    async remove(id) { const r = await call(`${base}?id=eq.${id}`, { method: 'DELETE' }); return Array.isArray(r) && r.length > 0; }
  };
}

const store = SUPABASE_URL && SUPABASE_KEY ? supabaseStore() : memoryStore();

module.exports = { store, validate, ValidationError };
