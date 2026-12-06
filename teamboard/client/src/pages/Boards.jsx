import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function Boards() {
  const [boards, setBoards] = useState([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/boards').then((r) => setBoards(r.data.boards)).catch((e) => setError(errMsg(e)));
  }, []);

  async function create(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const r = await api.post('/boards', { title });
      setBoards([r.data.board, ...boards]);
      setTitle('');
    } catch (err) {
      setError(errMsg(err));
    }
  }

  return (
    <section>
      <h2>Your boards</h2>
      <form className="row" onSubmit={create}>
        <input placeholder="New board name" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button>Create</button>
      </form>
      {error && <p className="error">{error}</p>}
      <div className="grid">
        {boards.map((b) => (
          <Link key={b._id} to={`/boards/${b._id}`} className="card board-tile">
            <strong>{b.title}</strong>
            <span className="muted">{b.members.length} member{b.members.length > 1 ? 's' : ''}</span>
          </Link>
        ))}
        {!boards.length && <p className="muted">No boards yet. Create your first one above.</p>}
      </div>
    </section>
  );
}
