import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { errMsg } from '../api.js';

export default function Auth() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
      {mode === 'register' && (
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
      )}
      <input type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
      <input
        type="password"
        placeholder="Password (min 8 characters)"
        value={form.password}
        onChange={set('password')}
        required
      />
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setError('');
          setMode(mode === 'login' ? 'register' : 'login');
        }}
      >
        {mode === 'login' ? "No account? Sign up" : 'Have an account? Log in'}
      </button>
    </form>
  );
}
