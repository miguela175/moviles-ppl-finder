const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const db = require('../db');
const { auth, sign } = require('../middleware/auth');
const upload = require('../upload');

const router = express.Router();

const LIMITS = { name: 40, bio: 160, email: 120, password: 72 };

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, bio: u.bio || '', avatar: u.avatar || '', createdAt: u.created_at };
}

function validateName(name) {
  const value = String(name || '').trim();
  if (value.length < 2) return 'El nombre debe tener al menos 2 caracteres';
  if (value.length > LIMITS.name) return `El nombre no puede superar ${LIMITS.name} caracteres`;
  return null;
}

function validateEmail(email) {
  const value = String(email || '').trim();
  if (value.length > LIMITS.email) return `El correo no puede superar ${LIMITS.email} caracteres`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Ingresa un correo válido';
  return null;
}

function validateBio(bio) {
  if (String(bio || '').length > LIMITS.bio) return `La descripción no puede superar ${LIMITS.bio} caracteres`;
  return null;
}

function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (value.length > LIMITS.password) return `La contraseña no puede superar ${LIMITS.password} caracteres`;
  if (!/[A-Za-z]/.test(value)) return 'La contraseña debe incluir al menos una letra';
  if (!/[0-9]/.test(value)) return 'La contraseña debe incluir al menos un número';
  return null;
}

router.post('/register', upload.single('avatar'), (req, res) => {
  try {
    const { name, email, password, bio } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Nombre, correo y contraseña son requeridos' });
    const nameError = validateName(name) || validateEmail(email) || validateBio(bio) || validatePassword(password);
    if (nameError) return res.status(400).json({ error: nameError });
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
      const emailError = validateEmail(nextEmail);
      if (emailError) return res.status(400).json({ error: emailError });
      const exists = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(nextEmail, user.id);
      if (exists) return res.status(409).json({ error: 'Ese correo ya está en uso' });
    }
    const updateError = validateName(nextName) || validateBio(nextBio);
    if (updateError) return res.status(400).json({ error: updateError });
    let nextPassword = user.password;
    if (password) {
      const passwordError = validatePassword(password);
      if (passwordError) return res.status(400).json({ error: passwordError });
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
