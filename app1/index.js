const API = "http://localhost:5050";
let me = null;
let selectedStore = null;
let cart = [];

const el = (id) => document.getElementById(id);

function requireSession(){
  const s = localStorage.getItem('session');
  if (!s) { window.location.href = '/auth'; return null; }
  try { return JSON.parse(s).user; } catch(e){ window.location.href = '/auth'; return null; }
}

document.addEventListener('DOMContentLoaded', () => {
  me = requireSession();
  if (!me) return;
  el('me').textContent = `Hola, ${me.name} (${me.email})`;
  loadStores();
  loadMyOrders();
});

el('back').addEventListener('click', ()=> {
  localStorage.removeItem('session');
  window.location.href = '/auth';
});

async function loadStores(){
  const res = await fetch(`${API}/stores`);
  const stores = await res.json();
  const container = el('stores');
  container.innerHTML = '';
  stores.forEach(s => {
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `
      <div class="grid" style="flex:1">
        <strong>${s.name}</strong>
        <span class="small">${s.isOpen ? 'Abierta' : 'Cerrada'} • ${s.availableProducts} productos</span>
      </div>
      <button data-id="${s.id}">Ver</button>
    `;
    div.querySelector('button').onclick = () => viewStore(s.id);
    container.appendChild(div);
  });
}

async function viewStore(id){
  const res = await fetch(`${API}/stores/${id}`);
  const store = await res.json();
  selectedStore = store;

  const detail = el('storeDetail');
  detail.innerHTML = `
    <h3>
      ${store.name} 
      <span class="badge">${store.isOpen ? 'Abierta' : 'Cerrada'}</span>
    </h3>
    <p class="small">${store.description || "Sin descripción disponible"}</p>
  `;

  store.products.forEach(p => {
    const row = document.createElement('div');
    row.className = 'product';
    row.innerHTML = `
      <img src="${p.image || 'https://picsum.photos/seed/x/200/140'}" alt="">
      <div style="flex:1">
        <strong>${p.name}</strong>
        <div class="small">$${p.price}</div>
      </div>
      <button>Agregar</button>
    `;
    row.querySelector('button').onclick = () => addToCart(p);
    detail.appendChild(row);
  });
}

function addToCart(p){
  const found = cart.find(i => i.productId === p.id);
  if (found) found.qty += 1;
  else cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1 });
  renderCart();
}

function renderCart(){
  const c = el('cart');
  if (cart.length === 0) { c.textContent = 'Vacío'; return; }
  let total = 0;
  c.innerHTML = '';
  cart.forEach(i => {
    total += i.qty * i.price;
    const row = document.createElement('div');
    row.className = 'product';
    row.innerHTML = `
      <div style="flex:1">
        <strong>${i.name}</strong>
        <div class="small">${i.qty} x $${i.price}</div>
      </div>
      <button>-</button>
    `;
    row.querySelector('button').onclick = () => { 
      i.qty -= 1; 
      if (i.qty<=0) cart = cart.filter(x=>x!==i); 
      renderCart(); 
    };
    c.appendChild(row);
  });
  const totalEl = document.createElement('div');
  totalEl.innerHTML = `<strong>Total: $${total}</strong>`;
  c.appendChild(totalEl);
}

el('checkout').addEventListener('click', async () => {
  me = requireSession();
  if (!me) return;
  if (!selectedStore) return alert('Selecciona una tienda');
  if (cart.length === 0) return alert('Carrito vacío');
  const address = el('address').value.trim();
  if (!address) return alert('Escribe una dirección');
  const paymentMethod = el('payment').value;
  const body = {
  consumerId: me.id,
  items: cart.map(i => ({ productId: i.productId, qty: i.qty })),
  address,
  paymentMethod
};
  const res = await fetch(`${API}/orders`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (data.error) { el('orderMsg').textContent = data.error; return; }
  el('orderMsg').textContent = `Orden creada #${data.id} por $${data.total}`;
  cart = []; 
  renderCart(); 
  loadMyOrders();
});

async function loadMyOrders(){
  me = requireSession();
  if (!me) return;
  const res = await fetch(`${API}/orders?consumerId=${me.id}`);
  const orders = await res.json();
  const container = el('myOrders');
  container.innerHTML = '';
  orders.slice().reverse().forEach(o => {
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `
      <div style="flex:1">
        <strong>Orden ${o.id}</strong>
        <div class="small">${o.items.length} items • $${o.total} • ${o.status}</div>
        <div class="small">${new Date(o.createdAt).toLocaleString()}</div>
      </div>
    `;
    container.appendChild(div);
  });
}
