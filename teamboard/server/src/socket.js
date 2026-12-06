import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Board from './models/Board.js';

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true },
  });

  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth?.token, process.env.JWT_ACCESS_SECRET);
      socket.data.user = { id: payload.id, name: payload.name };
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  const broadcastPresence = async (room, excludeId) => {
    const sockets = await io.in(room).fetchSockets();
    const names = [...new Set(sockets.filter((s) => s.id !== excludeId).map((s) => s.data.user.name))];
    io.to(room).emit('presence', names);
  };

  io.on('connection', (socket) => {
    socket.on('board:join', async (boardId) => {
      if (!mongoose.isValidObjectId(boardId)) return;
      const board = await Board.findById(boardId);
      // Only members may subscribe to a board's events
      if (!board?.members.some((m) => m.user.toString() === socket.data.user.id)) return;
      const room = `board:${boardId}`;
      socket.join(room);
      broadcastPresence(room);
    });

    socket.on('board:leave', (boardId) => {
      const room = `board:${boardId}`;
      socket.leave(room);
      broadcastPresence(room);
    });

    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room.startsWith('board:')) broadcastPresence(room, socket.id);
      }
    });
  });

  return io;
}
