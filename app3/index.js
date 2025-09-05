const API = "http://localhost:5050";
let me = null;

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
  refresh();
});

el('back').addEventListener('click', ()=> {
  localStorage.removeItem('session');
  window.location.href = '/auth';
});

async function refresh(){
  await loadAvailable();
  await loadMine();
}

async function loadAvailable(){
  const res = await fetch(`${API}/orders/available`);
  const orders = await res.json();
  const container = el('available');
  container.innerHTML = '';
  if (orders.length === 0) container.textContent = 'No hay órdenes por ahora.';
  orders.forEach(o => {
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `<div style="flex:1">
      <strong>Orden ${o.id}</strong>
      <div class="small">${o.items.length} items • $${o.total}</div>
      <div class="small">${o.address} • pago: ${o.paymentMethod}</div>
    </div>
    <button>Aceptar</button>`;
    div.querySelector('button').onclick = async () => {
      await fetch(`${API}/orders/${o.id}/accept`, {
        method:'PUT', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ riderId: me.id })
      });
      await refresh();
    };
    container.appendChild(div);
  });
}

async function loadMine(){
  const res = await fetch(`${API}/riders/${me.id}/orders`);
  const orders = await res.json();
  const container = el('mine');
  container.innerHTML = '';
  orders.slice().reverse().forEach(o => {
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `<div style="flex:1">
      <strong>Orden ${o.id}</strong>
      <div class="small">${o.items.length} items • $${o.total} • ${o.status}</div>
      <div class="small">${new Date(o.createdAt).toLocaleString()}</div>
    </div>`;
    container.appendChild(div);
  });
}
