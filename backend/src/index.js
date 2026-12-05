require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const db = require('./db');
const { JWT_SECRET } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const peopleRoutes = require('./routes/people');
const { router: chatRoutes, getMatchForUser } = require('./routes/chat');

const uploadDir = path.join(__dirname, '..', 'uploads');
const fs = require('fs');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

app.set('io', io);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/', (req, res) => res.json({ ok: true, name: 'Conecta API' }));
app.use('/api/auth', authRoutes);
app.use('/api', peopleRoutes);
app.use('/api/chat', chatRoutes);

app.use((err, req, res, next) => {
  if (err) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message || 'Error en la solicitud' });
  }
  next();
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('unauthorized'));
    const payload = jwt.verify(token, JWT_SECRET);
    socket.userId = payload.id;
    next();
  } catch (e) {
    next(new Error('unauthorized'));
  }
});

io.on('connection', (socket) => {
  socket.join(`user:${socket.userId}`);

  socket.on('match:join', (matchId) => {
    const match = getMatchForUser(matchId, socket.userId);
    if (match) socket.join(`match:${matchId}`);
  });

  socket.on('match:leave', (matchId) => {
    socket.leave(`match:${matchId}`);
  });

  const relayTyping = (matchId, typing) => {
    const match = getMatchForUser(matchId, socket.userId);
    if (!match) return;
    socket.to(`match:${match.id}`).emit('typing', { matchId: match.id, userId: socket.userId, typing });
  };

  socket.on('typing:start', (payload) => relayTyping(payload && payload.matchId, true));
  socket.on('typing:stop', (payload) => relayTyping(payload && payload.matchId, false));

  socket.on('message:send', (payload, ack) => {
    try {
      const { matchId, content } = payload || {};
      const match = getMatchForUser(matchId, socket.userId);
      if (!match) return ack && ack({ error: 'Chat no encontrado' });
      const text = String(content || '').trim();
      if (!text) return ack && ack({ error: 'Mensaje vacío' });
      const msg = {
        id: require('uuid').v4(),
        match_id: match.id,
        sender_id: socket.userId,
        type: 'text',
        content: text,
        created_at: new Date().toISOString(),
      };
      db.prepare('INSERT INTO messages (id, match_id, sender_id, type, content, created_at) VALUES (?,?,?,?,?,?)')
        .run(msg.id, msg.match_id, msg.sender_id, msg.type, msg.content, msg.created_at);
      const out = { id: msg.id, matchId: msg.match_id, senderId: msg.sender_id, type: msg.type, content: msg.content, createdAt: msg.created_at };
      io.to(`match:${match.id}`).emit('message:new', out);
      const otherId = match.user_a === socket.userId ? match.user_b : match.user_a;
      io.to(`user:${otherId}`).emit('chat:updated', { matchId: match.id, lastMessage: out });
      ack && ack({ ok: true, message: out });
    } catch (e) {
      ack && ack({ error: 'Error al enviar' });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`API escuchando en puerto ${PORT}`);
});
