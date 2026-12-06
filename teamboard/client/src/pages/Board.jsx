import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { errMsg, getToken } from '../api.js';

const COLUMNS = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'In progress' },
  { key: 'done', label: 'Done' },
];

// Insert or replace by _id, so REST responses and socket events never duplicate a card.
const upsert = (list, item) =>
  list.some((x) => x._id === item._id)
    ? list.map((x) => (x._id === item._id ? item : x))
    : [...list, item];

export default function Board() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);
  const [role, setRole] = useState('member');
  const [online, setOnline] = useState([]);
  const [title, setTitle] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(null);

  useEffect(() => {
    let socket;
    api
      .get(`/boards/${id}`)
      .then((r) => {
        setBoard(r.data.board);
        setTasks(r.data.tasks);
        setActivity(r.data.activity);
        setRole(r.data.role);

        socket = io(import.meta.env.VITE_API_URL || undefined, { auth: { token: getToken() } });
        socket.on('connect', () => socket.emit('board:join', id));
        socket.on('task:created', (t) => setTasks((l) => upsert(l, t)));
        socket.on('task:updated', (t) => setTasks((l) => upsert(l, t)));
        socket.on('task:deleted', ({ id: tid }) => setTasks((l) => l.filter((t) => t._id !== tid)));
        socket.on('activity:new', (a) => setActivity((l) => [a, ...l.filter((x) => x._id !== a._id)].slice(0, 30)));
        socket.on('members:updated', (members) => setBoard((b) => ({ ...b, members })));
        socket.on('presence', setOnline);
        socket.on('board:deleted', () => navigate('/'));
      })
      .catch((e) => {
        setError(errMsg(e));
      });
    return () => {
      if (socket) {
        socket.emit('board:leave', id);
        socket.disconnect();
      }
    };
  }, [id, navigate]);

  const canManage = role === 'owner' || role === 'admin';

  async function addTask(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const r = await api.post(`/boards/${id}/tasks`, { title });
      setTasks((l) => upsert(l, r.data.task));
      setTitle('');
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function moveTask(taskId, status) {
    const task = tasks.find((t) => t._id === taskId);
    if (!task || task.status === status) return;
    setTasks((l) => l.map((t) => (t._id === taskId ? { ...t, status } : t))); // optimistic
    try {
      await api.patch(`/boards/${id}/tasks/${taskId}`, { status });
    } catch (err) {
      setTasks((l) => l.map((t) => (t._id === taskId ? task : t))); // roll back
      setError(errMsg(err));
    }
  }

  async function removeTask(taskId) {
    try {
      await api.delete(`/boards/${id}/tasks/${taskId}`);
      setTasks((l) => l.filter((t) => t._id !== taskId));
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function addMember(e) {
    e.preventDefault();
    try {
      const r = await api.post(`/boards/${id}/members`, { email: invite });
      setBoard((b) => ({ ...b, members: r.data.members }));
      setInvite('');
      setError('');
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function deleteBoard() {
    if (!window.confirm('Delete this board and all its tasks?')) return;
    await api.delete(`/boards/${id}`).catch((e) => setError(errMsg(e)));
  }

  if (!board) return <p className={error ? 'error' : 'center muted'}>{error || 'Loading…'}</p>;

  return (
    <div className="layout">
      <section>
        <div className="row between">
          <h2>{board.title}</h2>
          <div className="row">
            {online.length > 0 && <span className="pill">● {online.length} online: {online.join(', ')}</span>}
            {role === 'owner' && <button className="ghost danger" onClick={deleteBoard}>Delete board</button>}
          </div>
        </div>

        <form className="row" onSubmit={addTask}>
          <input placeholder="Add a task…" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button>Add</button>
        </form>
        {error && <p className="error">{error}</p>}

        <div className="columns">
          {COLUMNS.map((col) => (
            <div
              key={col.key}
              className={`column ${dragOver === col.key ? 'over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(col.key);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                setDragOver(null);
                moveTask(e.dataTransfer.getData('text/plain'), col.key);
              }}
            >
              <h3>{col.label} <span className="muted">{tasks.filter((t) => t.status === col.key).length}</span></h3>
              {tasks
                .filter((t) => t.status === col.key)
                .sort((a, b) => a.order - b.order)
                .map((t) => (
                  <div
                    key={t._id}
                    className="task"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', t._id)}
                  >
                    <span>{t.title}</span>
                    <button className="x" title="Delete" onClick={() => removeTask(t._id)}>×</button>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </section>

      <aside>
        <div className="card">
          <h3>Members</h3>
          <ul className="plain">
            {board.members.map((m) => (
              <li key={m.user._id}>{m.user.name} <span className="muted">· {m.role}</span></li>
            ))}
          </ul>
          {canManage && (
            <form className="row" onSubmit={addMember}>
              <input type="email" placeholder="Invite by email" value={invite} onChange={(e) => setInvite(e.target.value)} />
              <button>Add</button>
            </form>
          )}
        </div>
        <div className="card">
          <h3>Activity</h3>
          <ul className="plain feed">
            {activity.map((a) => (
              <li key={a._id}>
                {a.text}
                <div className="muted small">{new Date(a.createdAt).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
