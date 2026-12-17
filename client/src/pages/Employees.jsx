import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import EmployeeCard from '../components/EmployeeCard';
import * as authService from '../services/authService';

const emptyEmployee = { username: '', name: '', department: '', contactNumber: '', password: '' };

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(emptyEmployee);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    authService.listEmployees().then((items) => {
      if (active) setEmployees(items);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error || requestError.message || 'Could not load employees.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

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

  async function removeEmployee(employee) {
    const confirmed = window.confirm(
      `Delete ${employee.name} (@${employee.username})? Their tasks and history will be kept and unassigned.`,
    );
    if (!confirmed || deletingId) return;

    setDeletingId(employee.id);
    setError('');
    setNotice('');
    try {
      const result = await authService.deleteEmployee(employee.id);
      setEmployees((current) => current.filter((item) => item.id !== employee.id));
      const taskCount = result.unassignedTaskCount || 0;
      setNotice(`${employee.name} was deleted. ${taskCount} assigned ${taskCount === 1 ? 'task was' : 'tasks were'} kept and unassigned.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not delete the employee account.');
    } finally {
      setDeletingId('');
    }
  }

  function bind(field) {
    return {
      value: form[field],
      onChange: (event) => setForm((current) => ({ ...current, [field]: event.target.value })),
    };
  }

  return (
    <section className="employee-management">
      <div className="reports-intro">
        <p className="eyebrow">TEAM MANAGEMENT</p>
        <p className="muted">Create employee accounts and review your team directory.</p>
      </div>

      {error && <p className="error report-message" role="alert">{error}</p>}
      {notice && <p className="success report-message" role="status">{notice}</p>}

      <section className="panel employee-create-panel">
        <div className="report-section-heading">
          <h2>Create employee account</h2>
          <UserPlus size={19} aria-hidden="true" />
        </div>
        <form className="employee-form" onSubmit={addEmployee}>
          <label>Username<input autoComplete="off" minLength={3} maxLength={30} required {...bind('username')} /></label>
          <label>Name<input autoComplete="name" required {...bind('name')} /></label>
          <label>Department<input required {...bind('department')} /></label>
          <label>Contact number<input type="tel" autoComplete="tel" {...bind('contactNumber')} /></label>
          <label>Temporary password<input type="password" autoComplete="new-password" minLength={10} required {...bind('password')} /></label>
          <p className="muted">New accounts are created as employees. They can update their profile and change their password after signing in.</p>
          <button className="primary" disabled={busy}><UserPlus size={17} />{busy ? 'Creating…' : 'Create employee'}</button>
        </form>
      </section>

      <section className="report-section">
        <div className="report-section-heading">
          <h2>Employee directory</h2>
          <span>{employees.length} {employees.length === 1 ? 'employee' : 'employees'}</span>
        </div>
        {loading ? <p className="empty" role="status">Loading employees…</p>
          : employees.length ? <div className="employee-grid">{employees.map((employee) => (
            <EmployeeCard
              key={employee.id}
              employee={employee}
              onDelete={removeEmployee}
              deleting={deletingId === employee.id}
              deleteDisabled={Boolean(deletingId)}
            />
          ))}</div>
            : <p className="empty">No employee accounts have been created yet.</p>}
      </section>
    </section>
  );
}
