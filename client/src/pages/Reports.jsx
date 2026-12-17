import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import * as authService from '../services/authService';

const emptyEmployee = { username: '', name: '', department: '', contactNumber: '', password: '' };

function EmployeeCard({ employee }) {
  return (
    <article className="employee-card">
      <h3>{employee.name}</h3>
      <dl>
        <div><dt>Username</dt><dd>{employee.username}</dd></div>
        <div><dt>Department</dt><dd>{employee.department}</dd></div>
        <div><dt>Role</dt><dd>{employee.role}</dd></div>
        <div><dt>Contact number</dt><dd>{employee.contactNumber || 'Not provided'}</dd></div>
      </dl>
    </article>
  );
}

export default function Reports({ user }) {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(emptyEmployee);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [workUpdates, setWorkUpdates] = useState([]);
  const [workUpdatesError, setWorkUpdatesError] = useState('');

  useEffect(() => {
    let active = true;
    authService.listEmployees().then((items) => {
      if (active) setEmployees(items);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error || requestError.message || 'Could not load employee reports.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (user.role !== 'manager') return undefined;
    let active = true;
    const loadWorkUpdates = async () => {
      try {
        const updates = await authService.listWorkUpdates();
        if (active) {
          setWorkUpdates(updates);
          setWorkUpdatesError('');
        }
      } catch (requestError) {
        if (active) setWorkUpdatesError(requestError.response?.data?.error || requestError.message || 'Could not load work updates.');
      }
    };
    loadWorkUpdates();
    const interval = window.setInterval(loadWorkUpdates, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [user.role]);

  async function addEmployee(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const created = await authService.createEmployee(form);
      setEmployees((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      setForm(emptyEmployee);
      setNotice(`Account created for ${created.name}. Give them their username and temporary password securely.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not create the employee account.');
    } finally {
      setBusy(false);
    }
  }

  function bind(field) {
    return {
      value: form[field],
      onChange: (event) => setForm((current) => ({ ...current, [field]: event.target.value })),
    };
  }

  return (
    <section className="reports-page">
      <p className="muted">{user.role === 'manager'
        ? 'Employee directory: managers can view every employee profile.'
        : 'This report only shows your own employee details.'}</p>

      {user.role === 'manager' && (
        <details className="panel add-employee">
          <summary><UserPlus size={18} />Create employee account</summary>
          <form className="employee-form" onSubmit={addEmployee}>
            <label>Username<input autoComplete="off" minLength={3} maxLength={30} required {...bind('username')} /></label>
            <label>Name<input autoComplete="name" required {...bind('name')} /></label>
            <label>Department<input required {...bind('department')} /></label>
            <label>Contact number<input type="tel" autoComplete="tel" {...bind('contactNumber')} /></label>
            <label>Temporary password<input type="password" autoComplete="new-password" minLength={10} required {...bind('password')} /></label>
            <p className="muted">New accounts are created as employees. They can update their profile and change their password after signing in.</p>
            <button className="primary" disabled={busy}><UserPlus size={17} />{busy ? 'Creating…' : 'Create employee'}</button>
          </form>
        </details>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success" role="status">{notice}</p>}
      {user.role === 'manager' && (
        <section className="work-updates" aria-labelledby="work-updates-title">
          <div className="section-heading">
            <h2 id="work-updates-title">Current work updates</h2>
            <small>Refreshes automatically</small>
          </div>
          {workUpdatesError && <p className="error" role="alert">{workUpdatesError}</p>}
          {workUpdates.length
            ? <ul className="work-update-list">{workUpdates.map((update) => (
              <li key={update.id}>
                <strong>{update.employeeName}</strong>
                <span>{update.message}</span>
                <time dateTime={update.createdAt}>{new Date(update.createdAt).toLocaleString()}</time>
              </li>
            ))}</ul>
            : <p className="empty">No one has reported active work yet.</p>}
        </section>
      )}
      <h2>{user.role === 'manager' ? `Employees (${employees.length})` : 'Your report'}</h2>
      {loading ? <p className="empty" role="status">Loading report…</p>
        : employees.length ? <div className="employee-grid">{employees.map((employee) => <EmployeeCard key={employee.id} employee={employee} />)}</div>
          : <p className="empty">No employee accounts have been created yet.</p>}
    </section>
  );
}
