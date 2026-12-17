import { KeyRound, Save } from 'lucide-react';
import { useState } from 'react';
import * as authService from '../services/authService';

export default function Profile({ user, onUserUpdated }) {
  const [profile, setProfile] = useState({
    name: user.name,
    department: user.department,
    contactNumber: user.contactNumber || '',
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(user.role !== 'employee');

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await authService.updateProfile(profile);
      setProfile({ name: updated.name, department: updated.department, contactNumber: updated.contactNumber || '' });
      onUserUpdated(updated);
      setNotice('Profile saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not save your profile.');
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed. Your password is never displayed in your profile.');
      setShowPasswordForm(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not change your password.');
    } finally {
      setBusy(false);
    }
  }

  function bind(field) {
    return {
      value: profile[field],
      onChange: (event) => setProfile((current) => ({ ...current, [field]: event.target.value })),
    };
  }

  return (
    <div className="profile-layout">
      <form className="panel profile-form" onSubmit={saveProfile}>
        <h2>Personal details</h2>
        <label>Name<input autoComplete="name" required {...bind('name')} /></label>
        <label>Department<input required {...bind('department')} /></label>
        <div className="profile-readonly"><span>Role</span><strong>{user.role}</strong></div>
        <label>Contact number<input type="tel" autoComplete="tel" {...bind('contactNumber')} /></label>
        <button className="primary" disabled={busy}><Save size={17} />Save profile</button>
      </form>

      {user.role === 'employee' && !showPasswordForm && (
        <button type="button" className="primary" onClick={() => setShowPasswordForm(true)}>
          <KeyRound size={17} />Change password
        </button>
      )}
      {showPasswordForm && (
        <form className="panel profile-form" onSubmit={savePassword}>
          <h2><KeyRound size={18} />Change password</h2>
          <p className="muted">Passwords are stored securely and cannot be viewed here.</p>
          <label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label>New password<input type="password" autoComplete="new-password" minLength={10} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <label>Confirm new password<input type="password" autoComplete="new-password" minLength={10} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          <button className="primary" disabled={busy}><KeyRound size={17} />Update password</button>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success" role="status">{notice}</p>}
    </div>
  );
}
