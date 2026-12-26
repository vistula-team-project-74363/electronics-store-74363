const $ = id => document.getElementById(id);
const money = v => (v === null || v === undefined || isNaN(v)) ? '–' :
  Number(v).toLocaleString('pl-PL', { style: 'currency', currency: 'PLN' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let products = [];

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ---------- Our products ----------
async function loadOurs() {
  try {
    products = await api('/api/products');
    renderOurs();
  } catch (e) {
    $('ourBody').innerHTML = `<tr><td colspan="6" class="error">Could not load products: ${esc(e.message)}</td></tr>`;
  }
}

function renderOurs() {
  $('ourCount').textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;
  if (!products.length) {
    $('ourBody').innerHTML = '<tr><td colspan="6" class="muted">No products yet. Add one above.</td></tr>';
    return;
  }
  $('ourBody').innerHTML = products.map(p => `
    <tr>
      <td>${p.id}</td>
      <td><strong>${esc(p.name)}</strong>${p.description ? `<div class="muted small">${esc(p.description)}</div>` : ''}</td>
      <td>${esc(p.category || '–')}</td>
      <td class="num">${money(p.price)}</td>
      <td class="num">${p.quantity ?? '–'}</td>
      <td class="row-actions">
        <button class="link" data-edit="${p.id}">Edit</button>
        <button class="link danger" data-del="${p.id}">Delete</button>
      </td>
    </tr>`).join('');
}

function resetForm() {
  $('productForm').reset();
  $('productId').value = '';
  $('saveBtn').textContent = 'Add product';
  $('cancelBtn').hidden = true;
}

function flash(text, isError = false) {
  const el = $('formMsg');
  el.textContent = text;
  el.className = 'msg' + (isError ? ' error' : ' ok');
  clearTimeout(flash.t);
  flash.t = setTimeout(() => (el.textContent = ''), 3500);
}

$('productForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('productId').value;
  const body = {
    name: $('name').value,
    price: $('price').value,
    category: $('category').value || null,
    quantity: $('quantity').value === '' ? null : $('quantity').value,
    description: $('description').value || null
  };
  try {
    if (id) {
      await api(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      flash('Product updated');
    } else {
      await api('/api/products', { method: 'POST', body: JSON.stringify(body) });
      flash('Product added');
    }
    resetForm();
    loadOurs();
  } catch (err) {
    flash(err.message, true);
  }
});

$('cancelBtn').addEventListener('click', resetForm);

$('ourBody').addEventListener('click', async e => {
  const editId = e.target.dataset.edit;
  const delId = e.target.dataset.del;
  if (editId) {
    const p = products.find(x => String(x.id) === editId);
    if (!p) return;
    $('productId').value = p.id;
    $('name').value = p.name;
    $('price').value = p.price;
    $('category').value = p.category || '';
    $('quantity').value = p.quantity ?? '';
    $('description').value = p.description || '';
    $('saveBtn').textContent = 'Save changes';
    $('cancelBtn').hidden = false;
    $('name').focus();
  }
  if (delId) {
    const p = products.find(x => String(x.id) === delId);
    if (!confirm(`Delete "${p ? p.name : delId}"?`)) return;
    try {
      await api(`/api/products/${delId}`, { method: 'DELETE' });
      flash('Product deleted');
      loadOurs();
    } catch (err) {
      flash(err.message, true);
    }
  }
});

// ---------- External products ----------
async function loadExternal() {
  $('extStatus').hidden = true;
  $('extList').innerHTML = '<p class="muted">Contacting the supplier… (a free server may need up to a minute to wake up)</p>';
  try {
    const data = await api('/api/external-products');
    $('extSource').textContent = data.source ? `Supplier: ${data.partner} — ${data.source}` : '';
    if (!data.available) {
      const st = $('extStatus');
      st.hidden = false;
      st.className = 'status warn';
      st.textContent = data.stale
        ? `The supplier API is not responding right now (${data.error}). Showing the last products received at ${new Date(data.fetchedAt).toLocaleTimeString()}.`
        : `The supplier API is temporarily unavailable (${data.error}). Our own products still work normally.`;
    }
    renderExternal(data.products || [], data.partner);
  } catch (e) {
    const st = $('extStatus');
    st.hidden = false;
    st.className = 'status warn';
    st.textContent = `External products could not be loaded (${e.message}). Our own products still work normally.`;
    renderExternal([], '');
  }
}

function renderExternal(list, partner) {
  $('extCount').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
  if (!list.length) {
    $('extList').innerHTML = '<p class="muted">No external products to show.</p>';
    return;
  }
  $('extList').innerHTML = list.map(p => `
    <article class="card">
      <span class="tag tag-ext small">External supplier</span>
      <h3>${esc(p.name)}</h3>
      ${p.author ? `<p class="small">by ${esc(p.author)}</p>` : ''}
      ${p.description ? `<p class="muted small">${esc(p.description)}</p>` : ''}
      <div class="card-foot">
        <strong>${money(p.price)}</strong>
        <span class="muted small">ID ${esc(p.id)}${p.category ? ' · ' + esc(p.category) : ''}</span>
      </div>
    </article>`).join('');
}

$('refreshExt').addEventListener('click', loadExternal);

// ---------- Header ----------
async function loadInfo() {
  try {
    const [health, info] = await Promise.all([api('/api/health'), api('/api/info')]);
    $('appName').textContent = info.app;
    document.title = info.app;
    $('health').textContent = `API online · ${health.storage === 'supabase' ? 'PostgreSQL (Supabase)' : 'in-memory demo data'}`;
    $('health').className = 'pill ok';
  } catch {
    $('health').textContent = 'API offline';
    $('health').className = 'pill bad';
  }
}

loadInfo();
loadOurs();
loadExternal();
