require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const cors = require('cors');

const app = express();
app.use(bodyParser.json());
app.use(cors());

// Serve frontend static files if you keep frontend in ../frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Postgres pool
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

// Utility: Haversine distance in meters
function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000; // m
  const toRad = v => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  const c = 2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// ---------- Public endpoints ----------

// Simple health check
app.get('/api/ping', (req, res) => res.json({ ok: true }));

// List locations (public)
app.get('/api/locations', async (req, res) => {
  try {
    const r = await pool.query('SELECT id, name, latitude, longitude, radius_m FROM locations ORDER BY id DESC');
    res.json(r.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'could not fetch locations' });
  }
});

// Register (student or admin)
app.post('/api/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'email & password required' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const r = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id,name,email,role',
      [name || null, email, hash, role || 'student']
    );
    res.json(r.rows[0]);
  } catch (err) {
    console.error(err?.detail || err);
    res.status(500).json({ error: 'registration failed' });
  }
});

// Login -> returns JWT
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const r = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    if (r.rowCount === 0) return res.status(401).json({ error: 'invalid credentials' });
    const user = r.rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'invalid credentials' });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, role: user.role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'login failed' });
  }
});

// ---------- Auth middleware ----------
function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'missing token' });
  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'invalid token' });
  }
}

// ---------- Protected endpoints ----------

// Create location (admin only)
app.post('/api/locations', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  const { name, latitude, longitude, radius_m } = req.body;
  if (!name || !latitude || !longitude) return res.status(400).json({ error: 'missing fields' });
  try {
    const r = await pool.query(
      'INSERT INTO locations (name, latitude, longitude, radius_m, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [name, latitude, longitude, radius_m || 50, req.user.id]
    );
    res.json(r.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'could not create location' });
  }
});

// Delete location (admin)
app.delete('/api/locations/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try {
    await pool.query('DELETE FROM locations WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'delete failed' });
  }
});

// Check-in (student)
app.post('/api/checkin', auth, async (req, res) => {
  const { latitude, longitude, location_id } = req.body;
  if (!latitude || !longitude || !location_id) return res.status(400).json({ error: 'lat,long,location_id required' });
  try {
    const lr = await pool.query('SELECT * FROM locations WHERE id=$1', [location_id]);
    if (lr.rowCount === 0) return res.status(404).json({ error: 'location not found' });
    const loc = lr.rows[0];
    const dist = distanceMeters(latitude, longitude, loc.latitude, loc.longitude);
    const status = dist <= loc.radius_m ? 'present' : 'outside';
    await pool.query(
      'INSERT INTO attendance (user_id, location_id, latitude, longitude, distance_m, status) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.user.id, location_id, latitude, longitude, dist, status]
    );
    res.json({ status, distance_m: dist });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'checkin failed' });
  }
});

// Attendance logs for a user
app.get('/api/attendance/me', auth, async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT a.*, l.name as location_name FROM attendance a JOIN locations l ON a.location_id=l.id WHERE a.user_id=$1 ORDER BY a.timestamp DESC',
      [req.user.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'could not fetch attendance' });
  }
});

// Admin: view all attendance
app.get('/api/attendance/all', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try {
    const r = await pool.query(
      `SELECT a.id, a.user_id, u.name as user_name, l.name as location_name, a.distance_m, a.status, a.timestamp
       FROM attendance a
       JOIN users u ON a.user_id = u.id
       JOIN locations l ON a.location_id = l.id
       ORDER BY a.timestamp DESC LIMIT 1000`
    );
    res.json(r.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'could not fetch logs' });
  }
});

// Fallback: serve index.html for SPA routes (safe pattern)
app.use((req, res, next) => {
  // Serve index.html only for GET requests (avoid interfering with API methods)
  if (req.method !== 'GET') return next();
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log('Server listening on', PORT));
