import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5050;
const DB_PATH = path.join(__dirname, "db.json");

app.use(cors());
app.use(express.json());

app.use("/auth", express.static(path.join(__dirname, "../auth")));
app.use("/app1", express.static(path.join(__dirname, "../app1")));
app.use("/app2", express.static(path.join(__dirname, "../app2")));
app.use("/app3", express.static(path.join(__dirname, "../app3")));

app.get("/", (req, res) => {
  res.redirect("/auth");
});

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ users:[], stores:[], orders:[] }, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}
function writeDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Autenticacion
app.post("/auth/login", (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password || !role) {
    return res.status(400).send({ error: "email, password y role requeridos" });
  }

  const db = readDB();
  let user = db.users.find(u => u.email === email && u.role === role);

  if (!user) {
    user = {
      id: 'u-' + role + '-' + uid(),
      role,
      name: email.split('@')[0],
      email,
      password
    };

    if (role === "store") {
      const storeId = "store-" + uid();
      user.storeId = storeId;

      db.stores.push({
        id: storeId,
        name: user.name + " (sin nombre aún)",
        description: "",
        isOpen: false,
        adminId: user.id,
        products: []
      });
    }

    db.users.push(user);
    writeDB(db);
  } else {
    if (user.password !== password) {
      return res.status(401).send({ error: "Contraseña incorrecta" });
    }
  }

  const { password: _, ...safeUser } = user;
  res.send({ user: safeUser });
});

// Tienditas
app.get("/stores", (req, res) => {
  const db = readDB();
  const result = db.stores.map(s => ({
    id: s.id,
    name: s.name,
    description: s.description,
    isOpen: s.isOpen,
    availableProducts: s.products.filter(p => p.available).length
  }));
  res.send(result);
});

app.get("/stores/:id", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });
  const products = store.products.filter(p => p.available);
  res.send({
    id: store.id,
    name: store.name,
    description: store.description,
    isOpen: store.isOpen,
    products
  });
});

// Admin de tienditas
app.get("/stores/:id/admin", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });
  res.send(store);
});

app.put("/stores/:id", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });

  const { name, description } = req.body || {};
  if (typeof name === "string") store.name = name;
  if (typeof description === "string") store.description = description;

  writeDB(db);
  res.send(store);
});

app.put("/stores/:id/open", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });
  const { isOpen } = req.body || {};
  if (typeof isOpen !== "boolean") return res.status(400).send({ error: "isOpen boolean required" });
  store.isOpen = isOpen;
  writeDB(db);
  res.send({ ok: true, store });
});

app.post("/stores/:id/products", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });
  const { name, price, available = true, image = '' } = req.body || {};
  if (!name || typeof price !== "number") return res.status(400).send({ error: "name and numeric price required" });
  const product = { id: 'p-' + uid(), name, price, available, image };
  store.products.push(product);
  writeDB(db);
  res.status(201).send(product);
});

app.put("/stores/:id/products/:pid", (req, res) => {
  const db = readDB();
  const store = db.stores.find(s => s.id === req.params.id);
  if (!store) return res.status(404).send({ error: "Store not found" });
  const product = store.products.find(p => p.id === req.params.pid);
  if (!product) return res.status(404).send({ error: "Product not found" });
  const { name, price, available, image } = req.body || {};
  if (typeof name === "string") product.name = name;
  if (typeof price === "number") product.price = price;
  if (typeof available === "boolean") product.available = available;
  if (typeof image === "string") product.image = image;
  writeDB(db);
  res.send(product);
});

// Órdenes
app.post("/orders", (req, res) => {
  const { consumerId, items, address, paymentMethod } = req.body || {};
  if (!consumerId || !Array.isArray(items) || !address || !paymentMethod) {
    return res.status(400).send({ error: "consumerId, items[], address, paymentMethod are required" });
  }

  const db = readDB();
  const lines = [];
  let total = 0;

  for (const it of items) {
    const store = db.stores.find(s => s.products.some(p => p.id === it.productId));
    if (!store) {
      return res.status(400).send({ error: `Product ${it.productId} not found in any store` });
    }
    if (!store.isOpen) {
      return res.status(400).send({ error: `Store ${store.name} is closed` });
    }

    const p = store.products.find(pp => pp.id === it.productId && pp.available);
    if (!p) return res.status(400).send({ error: `Invalid or unavailable product ${it.productId}` });

    const qty = Number(it.qty) || 1;
    total += p.price * qty;

    lines.push({
      productId: p.id,
      name: p.name,
      price: p.price,
      qty,
      storeId: store.id
    });
  }

  const order = {
    id: "o-" + uid(),
    consumerId,
    items: lines,
    total,
    address,
    paymentMethod,
    status: "pending",
    riderId: null,
    createdAt: new Date().toISOString()
  };

  db.orders.push(order);
  writeDB(db);
  res.status(201).send(order);
});


app.get("/orders", (req, res) => {
  const db = readDB();
  const { consumerId } = req.query;
  let orders = db.orders;
  if (consumerId) orders = orders.filter(o => o.consumerId === consumerId);
  res.send(orders);
});

app.get("/orders/available", (req, res) => {
  const db = readDB();
  const pending = db.orders.filter(o => o.status === "pending");
  res.send(pending);
});

app.get("/orders/:id", (req, res) => {
  const db = readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).send({ error: "Order not found" });
  res.send(order);
});

app.put("/orders/:id/accept", (req, res) => {
  const { riderId } = req.body || {};
  if (!riderId) return res.status(400).send({ error: "riderId required" });
  const db = readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).send({ error: "Order not found" });
  if (order.status !== "pending") return res.status(400).send({ error: "Order already taken" });
  order.status = "accepted";
  order.riderId = riderId;
  writeDB(db);
  res.send(order);
});

app.get("/riders/:id/orders", (req, res) => {
  const db = readDB();
  const orders = db.orders.filter(o => o.riderId === req.params.id);
  res.send(orders);
});

app.put("/orders/:id/complete", (req, res) => {
  const db = readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).send({ error: "Order not found" });
  if (order.status !== "accepted") return res.status(400).send({ error: "Only accepted orders can be completed" });
  order.status = "completed";
  writeDB(db);
  res.send(order);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`- Auth: http://localhost:${PORT}/auth`);
  console.log(`- App1 (consumer): http://localhost:${PORT}/app1`);
  console.log(`- App2 (store): http://localhost:${PORT}/app2`);
  console.log(`- App3 (rider): http://localhost:${PORT}/app3`);
});
