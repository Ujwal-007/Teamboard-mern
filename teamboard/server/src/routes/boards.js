import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Board from '../models/Board.js';
import Task, { STATUSES } from '../models/Task.js';
import Activity from '../models/Activity.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncH, HttpError } from '../utils.js';

const router = Router();
router.use(requireAuth);

const boardSchema = z.object({ title: z.string().min(1).max(80) });
const memberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'member']).default('member'),
});
const taskCreateSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
});
const taskUpdateSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(STATUSES).optional(),
  order: z.number().optional(),
});

async function loadBoard(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Board not found');
  const board = await Board.findById(id);
  const me = board?.members.find((m) => m.user.toString() === req.user.id);
  if (!board || !me) throw new HttpError(404, 'Board not found');
  return { board, role: me.role };
}

const emit = (req, boardId, event, payload) =>
  req.app.get('io')?.to(`board:${boardId}`).emit(event, payload);

async function log(req, boardId, text) {
  const activity = await Activity.create({
    board: boardId,
    user: req.user.id,
    text: `${req.user.name} ${text}`,
  });
  emit(req, boardId, 'activity:new', activity);
}

// ---- Boards ----
router.get(
  '/',
  asyncH(async (req, res) => {
    const boards = await Board.find({ 'members.user': req.user.id }).sort('-updatedAt');
    res.json({ boards });
  })
);

router.post(
  '/',
  asyncH(async (req, res) => {
    const { title } = boardSchema.parse(req.body);
    const board = await Board.create({ title, members: [{ user: req.user.id, role: 'owner' }] });
    await log(req, board.id, `created board "${title}"`);
    res.status(201).json({ board });
  })
);

router.get(
  '/:id',
  asyncH(async (req, res) => {
    const { board, role } = await loadBoard(req);
    await board.populate('members.user', 'name email');
    const [tasks, activity] = await Promise.all([
      Task.find({ board: board._id }).sort('order'),
      Activity.find({ board: board._id }).sort('-createdAt').limit(30),
    ]);
    res.json({ board, tasks, activity, role });
  })
);

router.delete(
  '/:id',
  asyncH(async (req, res) => {
    const { board, role } = await loadBoard(req);
    if (role !== 'owner') throw new HttpError(403, 'Only the owner can delete a board');
    await Promise.all([
      Task.deleteMany({ board: board._id }),
      Activity.deleteMany({ board: board._id }),
      board.deleteOne(),
    ]);
    emit(req, board.id, 'board:deleted', { id: board.id });
    res.status(204).end();
  })
);

router.post(
  '/:id/members',
  asyncH(async (req, res) => {
    const { board, role } = await loadBoard(req);
    if (!['owner', 'admin'].includes(role)) throw new HttpError(403, 'Not allowed');
    const { email, role: newRole } = memberSchema.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) throw new HttpError(404, 'No user with that email');
    if (board.members.some((m) => m.user.toString() === user.id)) {
      throw new HttpError(409, 'Already a member');
    }
    board.members.push({ user: user.id, role: newRole });
    await board.save();
    await board.populate('members.user', 'name email');
    await log(req, board.id, `added ${user.name} as ${newRole}`);
    emit(req, board.id, 'members:updated', board.members);
    res.status(201).json({ members: board.members });
  })
);

// ---- Tasks ----
router.post(
  '/:id/tasks',
  asyncH(async (req, res) => {
    const { board } = await loadBoard(req);
    const data = taskCreateSchema.parse(req.body);
    const order = await Task.countDocuments({ board: board._id, status: 'todo' });
    const task = await Task.create({ ...data, board: board._id, order, createdBy: req.user.id });
    emit(req, board.id, 'task:created', task);
    await log(req, board.id, `added task "${task.title}"`);
    res.status(201).json({ task });
  })
);

router.patch(
  '/:id/tasks/:taskId',
  asyncH(async (req, res) => {
    const { board } = await loadBoard(req);
    if (!mongoose.isValidObjectId(req.params.taskId)) throw new HttpError(404, 'Task not found');
    const task = await Task.findOne({ _id: req.params.taskId, board: board._id });
    if (!task) throw new HttpError(404, 'Task not found');

    const changes = taskUpdateSchema.parse(req.body);
    const statusChanged = changes.status && changes.status !== task.status;
    if (statusChanged && changes.order === undefined) {
      changes.order = await Task.countDocuments({ board: board._id, status: changes.status });
    }
    Object.assign(task, changes);
    await task.save();

    emit(req, board.id, 'task:updated', task);
    if (statusChanged) await log(req, board.id, `moved "${task.title}" to ${task.status}`);
    else if (changes.title || changes.description !== undefined) {
      await log(req, board.id, `edited "${task.title}"`);
    }
    res.json({ task });
  })
);

router.delete(
  '/:id/tasks/:taskId',
  asyncH(async (req, res) => {
    const { board, role } = await loadBoard(req);
    if (!mongoose.isValidObjectId(req.params.taskId)) throw new HttpError(404, 'Task not found');
    const task = await Task.findOne({ _id: req.params.taskId, board: board._id });
    if (!task) throw new HttpError(404, 'Task not found');
    const isCreator = task.createdBy.toString() === req.user.id;
    if (!isCreator && !['owner', 'admin'].includes(role)) {
      throw new HttpError(403, 'Only the creator or an admin can delete this task');
    }
    await task.deleteOne();
    emit(req, board.id, 'task:deleted', { id: task.id });
    await log(req, board.id, `deleted task "${task.title}"`);
    res.status(204).end();
  })
);

export default router;
