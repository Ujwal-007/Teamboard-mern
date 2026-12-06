import 'dotenv/config';
import http from 'http';
import mongoose from 'mongoose';
import app from './app.js';
import { initSocket } from './socket.js';

const { MONGO_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_ACCESS_SECRET || !JWT_REFRESH_SECRET) {
  console.error('Missing env vars. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const server = http.createServer(app);
app.set('io', initSocket(server));

await mongoose.connect(MONGO_URI);
console.log('MongoDB connected');
server.listen(PORT, () => console.log(`API listening on :${PORT}`));
