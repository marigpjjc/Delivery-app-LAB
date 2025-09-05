const API = "http://localhost:5050";
let me = null;
let store = null;

const el = (id) => document.getElementById(id);

function requireSession(){
  const s = localStorage.getItem('session');
  if (!s) { window.location.href = '/auth'; return null; }
  try { return JSON.parse(s).user; } catch(e){ window.location.href = '/auth'; return null; }
}

document.addEventListener('DOMContentLoaded', async () => {
  me = requireSession();
  if (!me) return;
  el('me').textContent = `Hola, ${me.name} (${me.email})`;
  await loadStore();
});

el('back').addEventListener('click', ()=> {
  localStorage.removeItem('session');
  window.location.href = '/auth';
});

async function loadStore(){
  if (!me?.storeId) {
    el('storeStatus').textContent = 'Este usuario no tiene tienda asociada.';
    return;
  }
  const res = await fetch(`${API}/stores/${me.storeId}/admin`);
  store = await res.json();
  renderStatus();
  renderProducts();
  el('storeName').value = store.name || '';
  el('storeDesc').value = store.description || '';
}

function renderStatus(){
  const s = el('storeStatus');
  s.innerHTML = `<h3>${store.name}</h3>
  <p class="small">Estado actual: <strong>${store.isOpen ? 'Abierta' : 'Cerrada'}</strong></p>
  <button id="toggle">${store.isOpen ? 'Cerrar' : 'Abrir'} tienda</button>`;
  s.querySelector('#toggle').onclick = async () => {
    const res = await fetch(`${API}/stores/${store.id}/open`, {
      method:'PUT', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ isOpen: !store.isOpen })
    });
    store = await res.json().then(d => d.store);
    renderStatus();
  };
}

el('addProduct').addEventListener('click', async () => {
  if (!store) return alert('Inicia sesión');
  const name = el('pname').value.trim();
  const price = Number(el('pprice').value);
  const image = el('pimage').value.trim();
  if (!name || !price) return alert('Completa nombre y precio');
  const res = await fetch(`${API}/stores/${store.id}/products`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ name, price, image, available:true })
  });
  const created = await res.json();
  if (created.error) return alert(created.error);
  el('pname').value = ''; el('pprice').value=''; el('pimage').value='';
  await loadStore();
});

el('saveStore').addEventListener('click', async () => {
  const name = el('storeName').value.trim();
  const description = el('storeDesc').value.trim();
  if (!name) return alert("Escribe un nombre para tu tienda");

  const res = await fetch(`${API}/stores/${store.id}`, {
    method:'PUT',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ name, description })
  });

  store = await res.json();
  alert("Datos de la tienda actualizados");
  renderStatus();
});

function renderProducts(){
  const list = document.getElementById('products');
  list.innerHTML = '';
  store.products.forEach(p => {
    const row = document.createElement('div');
    row.className = 'product';
    row.innerHTML = `<img src="${p.image || 'https://picsum.photos/seed/y/200/140'}"/>
    <div style="flex:1">
      <strong>${p.name}</strong>
      <div class="small">$${p.price}</div>
      <div class="small">Disponible: ${p.available ? 'Sí' : 'No'}</div>
    </div>
    <button>${p.available ? 'Ocultar' : 'Habilitar'}</button>`;
    row.querySelector('button').onclick = async () => {
      await fetch(`${API}/stores/${store.id}/products/${p.id}`, {
        method:'PUT', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ available: !p.available })
      });
      await loadStore();
    };
    list.appendChild(row);
  });
}
