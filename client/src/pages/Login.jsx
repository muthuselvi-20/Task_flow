import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import * as authService from '../services/authService';

export default function Login({ onLogin, initialError }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onLogin(await authService.login(username, password));
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-layout" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="login-mark" aria-hidden="true"><CheckCircle2 size={26} /></span>
          <h1 id="login-title">TaskFlow</h1>
          <p>Bring your team’s work into focus.</p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <div className="login-fields">
            <label>
              <span>Username</span>
              <input autoComplete="username" autoCapitalize="none" required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter your username" />
            </label>
            <label>
              <span>Password</span>
              <span className="login-password-field">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (!event.target.value) setShowPassword(false);
                  }}
                  placeholder="Enter your password"
                />
                {password && (
                  <button
                    className="login-password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-controls="login-password"
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                )}
              </span>
            </label>
          </div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="login-submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
            {!busy && <ArrowRight size={18} />}
          </button>
          <p className="login-security"><LockKeyhole size={14} />Your account is protected with secure sign-in.</p>
        </form>
      </section>
    </main>
  );
}
