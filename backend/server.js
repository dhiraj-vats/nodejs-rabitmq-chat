import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import pool from './db.js';
import { connectRabbit, sendMessage, consumeMessages } from './rabbit.js';
import session from 'express-session';
import jwt from 'jsonwebtoken';
const JWT_SECRET = 'supersecretkey'; // strong secret in prod




const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static('../frontend'));


// 🔹 WebSocket: Realtime updates
io.on('connection', (socket) => {
  console.log('User connected');
});

consumeMessages((msg) => {
  io.emit('newMessage', msg);
});

// await connectRabbit();
// server.listen(3000, () => console.log('Server running on port 3000'));\




app.use(session({
  secret: 'mysecretkey', // change this to a secure string
  resave: false,
  saveUninitialized: true
}));

// Logout route
app.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Middleware to protect chat routes
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ message: 'Login required' });
  next();
}


// Login route
app.post('/login', async (req, res) => {
  const { username } = req.body;
  const userResult = await pool.query('SELECT * FROM users WHERE name=$1', [username]);
  const user = userResult.rows[0];

  if (!user) return res.status(401).json({ message: 'User not found' });

  // Generate token
  const token = jwt.sign({ id: user.id, name: user.name }, JWT_SECRET, { expiresIn: '1h' });
  console.log("---------JWT=", token)

  // Optional: store token in DB for logout/check
  await pool.query('UPDATE users SET token=$1 WHERE id=$2', [token, user.id]);

  const data = await res.json({ success: true, token: token, user: { id: user.id, name: user.name }, test: true });



});

// Middleware to verify token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) return res.status(401).json({ message: 'Token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
}

// Protect routes
app.get('/users', authenticateToken, async (req, res) => {
  const result = await pool.query('SELECT * FROM users');
  res.json(result.rows);
});

app.get('/messages/:contactId', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const contactId = req.params.contactId;
  const result = await pool.query(
    `SELECT * FROM messages 
     WHERE (sender_id=$1 AND receiver_id=$2) 
        OR (sender_id=$2 AND receiver_id=$1)
     ORDER BY created_at ASC`,
    [userId, contactId]
  );
  res.json(result.rows);
});

app.post('/messages', authenticateToken, async (req, res) => {
  const sender_id = req.user.id;
  const { receiver_id, message } = req.body;
  const result = await pool.query(
    'INSERT INTO messages (sender_id, receiver_id, message) VALUES ($1, $2, $3) RETURNING *',
    [sender_id, receiver_id, message]
  );
  const newMsg = result.rows[0];
  sendMessage(newMsg);
  res.json(newMsg);
});



await connectRabbit();
consumeMessages((msg) => {
  io.emit("newMessage", msg);
});

server.listen(3000, () => console.log("🚀 Server running on port 3000"));