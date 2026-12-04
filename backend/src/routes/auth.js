const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const db = require('../db');
const { auth, sign } = require('../middleware/auth');
const upload = require('../upload');

const router = express.Router();

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, bio: u.bio || '', avatar: u.avatar || '', createdAt: u.created_at };
}

router.post('/register', upload.single('avatar'), (req, res) => {
  try {
    const { name, email, password, bio } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Nombre, correo y contraseña son requeridos' });
    if (String(password).length < 6) return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
    if (exists) return res.status(409).json({ error: 'El correo ya está registrado' });
    const id = uuid();
    const hash = bcrypt.hashSync(String(password), 10);
    const avatar = req.file ? `/uploads/${req.file.filename}` : '';
    db.prepare('INSERT INTO users (id, name, email, password, bio, avatar) VALUES (?,?,?,?,?,?)')
      .run(id, String(name).trim(), String(email).toLowerCase().trim(), hash, String(bio || '').trim(), avatar);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const token = sign(id);
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (e) {
    return res.status(500).json({ error: 'Error al registrar' });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Correo y contraseña requeridos' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
    if (!user || !bcrypt.compareSync(String(password), user.password)) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }
    const token = sign(user.id);
    return res.json({ token, user: publicUser(user) });
  } catch (e) {
    return res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  return res.json({ user: publicUser(user) });
});

router.put('/me', auth, upload.single('avatar'), (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    const { name, bio, email, password } = req.body || {};
    const nextName = name !== undefined ? String(name).trim() : user.name;
    const nextBio = bio !== undefined ? String(bio).trim() : user.bio;
    let nextEmail = user.email;
    if (email !== undefined && String(email).toLowerCase().trim() !== user.email) {
      nextEmail = String(email).toLowerCase().trim();
      const exists = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(nextEmail, user.id);
      if (exists) return res.status(409).json({ error: 'Ese correo ya está en uso' });
    }
    let nextPassword = user.password;
    if (password) {
      if (String(password).length < 6) return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      nextPassword = bcrypt.hashSync(String(password), 10);
    }
    const nextAvatar = req.file ? `/uploads/${req.file.filename}` : user.avatar;
    db.prepare('UPDATE users SET name=?, email=?, password=?, bio=?, avatar=? WHERE id=?')
      .run(nextName, nextEmail, nextPassword, nextBio, nextAvatar, user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    return res.json({ user: publicUser(updated) });
  } catch (e) {
    return res.status(500).json({ error: 'Error al actualizar perfil' });
  }
});

router.delete('/me', auth, (req, res) => {
  try {
    const id = req.userId;
    db.prepare('DELETE FROM messages WHERE sender_id = ?').run(id);
    db.prepare('DELETE FROM messages WHERE match_id IN (SELECT id FROM matches WHERE user_a = ? OR user_b = ?)').run(id, id);
    db.prepare('DELETE FROM matches WHERE user_a = ? OR user_b = ?').run(id, id);
    db.prepare('DELETE FROM swipes WHERE from_user = ? OR to_user = ?').run(id, id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Error al eliminar cuenta' });
  }
});

module.exports = router;
