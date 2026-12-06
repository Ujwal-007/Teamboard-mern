import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Auth from './pages/Auth.jsx';
import Boards from './pages/Boards.jsx';
import Board from './pages/Board.jsx';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="logo">▦ TeamBoard</Link>
        {user && (
          <div className="row">
            <span className="muted">{user.name}</span>
            <button className="ghost" onClick={logout}>Log out</button>
          </div>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/login" element={<Auth />} />
          <Route path="/" element={<Protected><Boards /></Protected>} />
          <Route path="/boards/:id" element={<Protected><Board /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
