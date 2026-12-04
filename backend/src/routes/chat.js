const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');
const { auth } = require('../middleware/auth');
const upload = require('../upload');

const router = express.Router();

function getMatchForUser(matchId, userId) {
  return db.prepare('SELECT * FROM matches WHERE id = ? AND (user_a = ? OR user_b = ?)').get(matchId, userId, userId);
}

router.get('/:matchId/messages', auth, (req, res) => {
  const match = getMatchForUser(req.params.matchId, req.userId);
  if (!match) return res.status(404).json({ error: 'Chat no encontrado' });
  const limit = Math.min(Number(req.query.limit) || 100, 200);
  const rows = db.prepare(`
    SELECT id, match_id, sender_id, type, content, created_at
    FROM messages WHERE match_id = ? ORDER BY created_at ASC LIMIT ?
  `).all(match.id, limit);
  res.json({
    messages: rows.map(m => ({
      id: m.id, matchId: m.match_id, senderId: m.sender_id, type: m.type, content: m.content, createdAt: m.created_at,
    })),
  });
});

router.post('/:matchId/messages', auth, upload.single('image'), (req, res) => {
  const match = getMatchForUser(req.params.matchId, req.userId);
  if (!match) return res.status(404).json({ error: 'Chat no encontrado' });

  let type = 'text';
  let content = '';
  if (req.file) {
    type = 'image';
    content = `/uploads/${req.file.filename}`;
  } else {
    content = String((req.body && req.body.content) || '').trim();
  }
  if (!content) return res.status(400).json({ error: 'Mensaje vacío' });

  const msg = {
    id: uuid(),
    match_id: match.id,
    sender_id: req.userId,
    type,
    content,
    created_at: new Date().toISOString(),
  };
  db.prepare('INSERT INTO messages (id, match_id, sender_id, type, content, created_at) VALUES (?,?,?,?,?,?)')
    .run(msg.id, msg.match_id, msg.sender_id, msg.type, msg.content, msg.created_at);

  const payload = { id: msg.id, matchId: msg.match_id, senderId: msg.sender_id, type: msg.type, content: msg.content, createdAt: msg.created_at };

  const io = req.app.get('io');
  io.to(`match:${match.id}`).emit('message:new', payload);

  const otherId = match.user_a === req.userId ? match.user_b : match.user_a;
  io.to(`user:${otherId}`).emit('chat:updated', { matchId: match.id, lastMessage: payload });

  return res.status(201).json({ message: payload });
});

module.exports = { router, getMatchForUser };
