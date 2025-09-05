const API = "http://localhost:5050";

const el = (id) => document.getElementById(id);

el('loginBtn').addEventListener('click', async () => {
  const email = el('email').value.trim();
  const password = el('password').value.trim();
  const role = el('role').value;

  if (!email || !password) return alert('Escribe email y contraseña');

  const res = await fetch(`${API}/auth/login`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ email, password, role })
  });

  const data = await res.json();
  if (data.error) {
    el('msg').textContent = data.error;
    return;
  }

  localStorage.setItem('session', JSON.stringify({ user: data.user }));

  if (data.user.role === 'consumer') window.location.href = '/app1';
  else if (data.user.role === 'store') window.location.href = '/app2';
  else if (data.user.role === 'rider') window.location.href = '/app3';
});
