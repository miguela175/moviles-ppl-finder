const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

function pair(a, b) {
  return a < b ? [a, b] : [b, a];
}

router.get('/users/:id', auth, (req, res) => {
  const user = db.prepare('SELECT id, name, bio, avatar, created_at FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  const [a, b] = pair(req.userId, user.id);
  const match = db.prepare('SELECT id FROM matches WHERE user_a = ? AND user_b = ?').get(a, b);
  res.json({
    user: { id: user.id, name: user.name, bio: user.bio || '', avatar: user.avatar || '', createdAt: user.created_at },
    isSelf: user.id === req.userId,
    matchId: match ? match.id : null,
  });
});

router.get('/discover', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.bio, u.avatar, u.created_at
    FROM users u
    WHERE u.id != ?
      AND u.id NOT IN (SELECT to_user FROM swipes WHERE from_user = ?)
    ORDER BY u.created_at DESC
    LIMIT 30
  `).all(req.userId, req.userId);
  res.json({ users: rows.map(u => ({ id: u.id, name: u.name, bio: u.bio || '', avatar: u.avatar || '' })) });
});

router.post('/swipe', auth, (req, res) => {
  const { toUserId, action } = req.body || {};
  if (!toUserId || !['like', 'pass'].includes(action)) return res.status(400).json({ error: 'Datos inválidos' });
  if (toUserId === req.userId) return res.status(400).json({ error: 'Acción inválida' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(toUserId);
  if (!target) return res.status(404).json({ error: 'Usuario no encontrado' });

  const existing = db.prepare('SELECT id FROM swipes WHERE from_user = ? AND to_user = ?').get(req.userId, toUserId);
  if (existing) return res.status(409).json({ error: 'Ya calificaste a este usuario' });

  db.prepare('INSERT INTO swipes (id, from_user, to_user, action) VALUES (?,?,?,?)')
    .run(uuid(), req.userId, toUserId, action);

  let match = null;
  if (action === 'like') {
    const reciprocal = db.prepare("SELECT id FROM swipes WHERE from_user = ? AND to_user = ? AND action = 'like'")
      .get(toUserId, req.userId);
    if (reciprocal) {
      const [a, b] = pair(req.userId, toUserId);
      const found = db.prepare('SELECT * FROM matches WHERE user_a = ? AND user_b = ?').get(a, b);
      if (found) {
        match = found;
      } else {
        const id = uuid();
        db.prepare('INSERT INTO matches (id, user_a, user_b) VALUES (?,?,?)').run(id, a, b);
        match = db.prepare('SELECT * FROM matches WHERE id = ?').get(id);
      }
    }
  }

  let matchPayload = null;
  if (match) {
    const otherId = match.user_a === req.userId ? match.user_b : match.user_a;
    const other = db.prepare('SELECT id, name, bio, avatar FROM users WHERE id = ?').get(otherId);
    matchPayload = {
      id: match.id,
      createdAt: match.created_at,
      user: { id: other.id, name: other.name, bio: other.bio || '', avatar: other.avatar || '' },
    };
  }

  return res.json({ ok: true, match: matchPayload });
});

router.get('/matches', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT m.id, m.created_at, m.user_a, m.user_b
    FROM matches m
    WHERE m.user_a = ? OR m.user_b = ?
    ORDER BY m.created_at DESC
  `).all(req.userId, req.userId);

  const result = rows.map(m => {
    const otherId = m.user_a === req.userId ? m.user_b : m.user_a;
    const other = db.prepare('SELECT id, name, bio, avatar FROM users WHERE id = ?').get(otherId);
    const last = db.prepare('SELECT content, type, created_at, sender_id FROM messages WHERE match_id = ? ORDER BY created_at DESC LIMIT 1').get(m.id);
    return {
      id: m.id,
      createdAt: m.created_at,
      user: other ? { id: other.id, name: other.name, bio: other.bio || '', avatar: other.avatar || '' } : null,
      lastMessage: last ? { content: last.content, type: last.type, createdAt: last.created_at, fromMe: last.sender_id === req.userId } : null,
    };
  }).filter(x => x.user);

  res.json({ matches: result });
});

module.exports = router;
