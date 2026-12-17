import { useEffect, useRef, useState } from 'react';
import { day } from '../services/taskService';
import * as authService from '../services/authService';

export const STATUSES = ['Todo', 'In Progress', 'Review', 'Done'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

// One dialog covers viewing details, creating, editing and deleting
export default function TaskForm({ task, actions, onClose, user }) {
  const ref = useRef(null);
  const [form, setForm] = useState({
    title: '', description: '', status: 'Todo', priority: 'Medium', dueDate: day(), project: '', labels: [],
    ...task, assigneeId: task.assigneeId || '',
  });
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(user.role === 'manager');
  const [employeeError, setEmployeeError] = useState('');
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  useEffect(() => {
    if (user.role !== 'manager') return undefined;
    let active = true;
    authService.listEmployees().then((items) => {
      if (active) setEmployees(items);
    }).catch((requestError) => {
      if (active) setEmployeeError(requestError.response?.data?.error || requestError.message || 'Could not load employees.');
    }).finally(() => {
      if (active) setLoadingEmployees(false);
    });
    return () => { active = false; };
  }, [user.role]);
  const bind = (name) => ({
    value: form[name] ?? '',
    onChange: (event) => setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  async function finish(action) {
    setBusy(true);
    if (await action()) onClose();
    else { setError('Could not save the change. Try again.'); setBusy(false); }
  }
  function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) return setError('Enter a title.');
    if (user.role === 'manager' && !task.id && !form.assigneeUsername?.trim()) {
      return setError('Select an employee username.');
    }
    finish(() => actions.save({ ...form, title: form.title.trim() }));
  }
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="dialog-title">
      <form onSubmit={submit} noValidate>
        <h2 id="dialog-title">{task.id ? 'Task details' : 'New task'}</h2>
        <label>Title<input autoFocus {...bind('title')} /></label>
        <label>Description<textarea rows="3" {...bind('description')} /></label>
        <div className="pair">
          <label>Status<select {...bind('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Priority<select {...bind('priority')}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label>Due date<input type="date" {...bind('dueDate')} /></label>
          <label>Project<input {...bind('project')} /></label>
          {user.role === 'manager' && (
            <label>Assign employee by username
              <select
                value={form.assigneeUsername || ''}
                onChange={(event) => setForm((current) => ({ ...current, assigneeUsername: event.target.value }))}
                required={!task.id}
                disabled={loadingEmployees}
              >
                <option value="">{loadingEmployees ? 'Loading employees…' : 'Select an employee username'}</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.username}>{employee.username} — {employee.name}</option>
                ))}
              </select>
              {employeeError && <small className="error" role="alert">{employeeError}</small>}
            </label>
          )}
        </div>
        {task.createdAt && <small>Created {new Date(task.createdAt).toLocaleDateString()}</small>}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions">
          {task.id && (confirm
            ? <button type="button" className="danger" disabled={busy} onClick={() => finish(() => actions.remove(task.id))}>Confirm delete</button>
            : <button type="button" className="danger" onClick={() => setConfirm(true)}>Delete</button>)}
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy || loadingEmployees || Boolean(employeeError)}>{busy ? 'Saving…' : 'Save task'}</button>
        </div>
      </form>
    </dialog>
  );
}
