const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme';
const DATA_FILE = path.join(__dirname, 'data', 'outfits.json');

// In-memory session store
const sessions = new Set();

// ── Cookie helpers ──
function parseCookies(req) {
  const cookies = {};
  (req.headers.cookie || '').split(';').forEach(c => {
    const [key, ...rest] = c.trim().split('=');
    if (key) cookies[key] = rest.join('=');
  });
  return cookies;
}

function getSession(req) {
  const cookies = parseCookies(req);
  const token = cookies['admin_session'];
  if (token && sessions.has(token)) return token;

  // Also accept Bearer token for API calls
  const auth = req.headers.authorization?.replace('Bearer ', '');
  if (auth && sessions.has(auth)) return auth;

  return null;
}

// ── Middleware ──
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// ── Multer config ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = req.query.type === 'product' ? 'products' : 'outfits';
    const dir = path.join(__dirname, 'uploads', type);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    if (!allowed.includes(ext)) {
      return cb(new Error('Invalid file type'));
    }
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// ── Data helpers ──
function readData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { meta: { title: 'nyxsogood showcase', description: "Nyx's outfit closet" }, outfits: [] };
  }
}

function writeData(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ── Auth middleware for API routes ──
function requireAuth(req, res, next) {
  if (!getSession(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ── Auth routes ──
app.post('/api/auth', (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.add(token);
  res.setHeader('Set-Cookie', `admin_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400`);
  res.json({ token });
});

app.post('/api/auth/logout', (req, res) => {
  const session = getSession(req);
  if (session) sessions.delete(session);
  res.setHeader('Set-Cookie', 'admin_session=; Path=/; HttpOnly; Max-Age=0');
  res.json({ ok: true });
});

// ── Health ──
app.get('/health', (req, res) => res.send('ok'));

// ── Public API (active outfits only) ──
app.get('/api/outfits', (req, res) => {
  const data = readData();
  const active = data.outfits.filter(o => o.status !== 'archived');
  res.json({ outfits: active });
});

// ── Admin page routes (server-side gated) ──
app.get('/admin', (req, res) => {
  if (!getSession(req)) {
    return res.sendFile(path.join(__dirname, 'admin', 'login.html'));
  }
  res.sendFile(path.join(__dirname, 'admin', 'index.html'));
});

// Serve admin static assets only when authenticated
app.get('/admin/admin.css', (req, res) => {
  if (!getSession(req)) return res.status(401).send('');
  res.sendFile(path.join(__dirname, 'admin', 'admin.css'));
});

app.get('/admin/admin.js', (req, res) => {
  if (!getSession(req)) return res.status(401).send('');
  res.sendFile(path.join(__dirname, 'admin', 'admin.js'));
});

// ── Admin API ──

// List all outfits (including archived)
app.get('/api/admin/outfits', requireAuth, (req, res) => {
  const data = readData();
  res.json({ outfits: data.outfits });
});

// Create outfit
app.post('/api/admin/outfits', requireAuth, (req, res) => {
  const data = readData();
  const outfit = {
    id: uuidv4(),
    name: req.body.name || 'Untitled',
    description: req.body.description || '',
    image: req.body.image || '',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    products: req.body.products || []
  };

  outfit.products = outfit.products.map(p => ({
    id: p.id || uuidv4(),
    name: p.name || '',
    image: p.image || '',
    tiktokUrl: p.tiktokUrl || ''
  }));

  data.outfits.unshift(outfit);
  writeData(data);
  res.status(201).json(outfit);
});

// Update outfit
app.put('/api/admin/outfits/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.outfits.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const outfit = data.outfits[idx];
  if (req.body.name !== undefined) outfit.name = req.body.name;
  if (req.body.description !== undefined) outfit.description = req.body.description;
  if (req.body.image !== undefined) outfit.image = req.body.image;
  if (req.body.products !== undefined) {
    outfit.products = req.body.products.map(p => ({
      id: p.id || uuidv4(),
      name: p.name || '',
      image: p.image || '',
      tiktokUrl: p.tiktokUrl || ''
    }));
  }
  outfit.updatedAt = new Date().toISOString();

  data.outfits[idx] = outfit;
  writeData(data);
  res.json(outfit);
});

// Archive / unarchive outfit
app.patch('/api/admin/outfits/:id/status', requireAuth, (req, res) => {
  const data = readData();
  const outfit = data.outfits.find(o => o.id === req.params.id);
  if (!outfit) return res.status(404).json({ error: 'Not found' });

  outfit.status = req.body.status === 'archived' ? 'archived' : 'active';
  outfit.updatedAt = new Date().toISOString();
  writeData(data);
  res.json(outfit);
});

// Delete outfit
app.delete('/api/admin/outfits/:id', requireAuth, (req, res) => {
  const data = readData();
  const idx = data.outfits.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const outfit = data.outfits[idx];
  deleteImageFile(outfit.image);
  outfit.products.forEach(p => deleteImageFile(p.image));

  data.outfits.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

// Upload image
app.post('/api/admin/upload', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  const type = req.query.type === 'product' ? 'products' : 'outfits';
  res.json({ url: `/uploads/${type}/${req.file.filename}` });
});

// ── Helpers ──
function deleteImageFile(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filePath = path.join(__dirname, imageUrl);
  try { fs.unlinkSync(filePath); } catch { /* ignore */ }
}

// ── Start ──
app.listen(PORT, () => {
  console.log(`nyxsogood running on port ${PORT}`);
});
