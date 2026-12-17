import { useEffect, useRef, useState } from 'react';
import { day } from '../services/taskService';
import * as authService from '../services/authService';

export const STATUSES = ['Todo', 'In Progress', 'Review', 'Done'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

function displayDate(value) {
  if (!value) return 'Not set';
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function displayDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TaskForm({ task, actions, onClose, user }) {
  const isManager = user.role === 'manager';
  const ref = useRef(null);
  const [form, setForm] = useState(() => ({
    ...task,
    title: task.title || '',
    description: task.description || '',
    status: task.status || 'Todo',
    priority: task.priority || 'Medium',
    startDate: task.startDate || (task.id ? '' : day()),
    dueDate: task.dueDate || (task.id ? '' : day()),
    progress: task.progress ?? (task.status === 'Done' ? 100 : 0),
    project: task.project || '',
    assigneeUsername: task.assigneeUsername || '',
  }));
  const history = task.history || [];
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(isManager);
  const [employeeError, setEmployeeError] = useState('');

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  useEffect(() => {
    if (!isManager) return undefined;
    let active = true;
    authService.listEmployees().then((items) => {
      if (active) setEmployees(items);
    }).catch((requestError) => {
      if (active) setEmployeeError(requestError.response?.data?.error || requestError.message || 'Could not load employees.');
    }).finally(() => {
      if (active) setLoadingEmployees(false);
    });
    return () => { active = false; };
  }, [isManager]);

  const bind = (name) => ({
    value: form[name] ?? '',
    onChange: (event) => setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  async function finish(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (await action()) onClose();
      else setError('Could not save the change. Check the fields and try again.');
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    setError('');
    if (isManager) {
      if (!form.title.trim()) return setError('Enter a task title.');
      if (form.startDate && form.dueDate && form.startDate > form.dueDate) {
        return setError('Start date must be on or before the due date.');
      }
      if (!employees.some((employee) => employee.username === form.assigneeUsername?.trim().toLowerCase())) {
        return setError('Select an employee from the suggestions.');
      }
      const taskFields = {
        title: form.title.trim(),
        description: form.description,
        status: form.status,
        priority: form.priority,
        startDate: form.startDate,
        dueDate: form.dueDate,
        project: form.project,
        labels: form.labels || [],
        assigneeUsername: form.assigneeUsername.trim().toLowerCase(),
        ...(task.id ? { id: task.id } : {}),
      };
      return finish(() => actions.save(taskFields));
    }

    const progress = Number(form.progress);
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      return setError('Progress must be a whole number from 0 to 100.');
    }
    return finish(() => actions.save({ id: task.id, status: form.status, progress }));
  }

  async function addComment(event) {
    event.preventDefault();
    const text = comment.trim();
    if (!text) {
      setError('Enter a comment before posting.');
      return;
    }
    setCommentBusy(true);
    setError('');
    try {
      const updatedTask = await actions.comment(task.id, text);
      if (!updatedTask) {
        setError('Could not post the comment. Try again.');
        return;
      }
      setComment('');
    } finally {
      setCommentBusy(false);
    }
  }

  const assignmentEvent = history.find((event) => event.action === 'created');
  const comments = history.filter((event) => event.action === 'comment').slice().reverse();
  const events = history.filter((event) => event.action !== 'comment').slice().reverse();

  return (
    <dialog ref={ref} className="task-dialog" onClose={onClose} aria-labelledby="dialog-title">
      <div className="task-dialog-content">
        <form className="task-edit-form" onSubmit={submit} noValidate>
          <div className="task-dialog-heading">
            <div>
              <p className="eyebrow">{task.id ? 'TASK DETAILS' : 'NEW ASSIGNMENT'}</p>
              <h2 id="dialog-title">{task.id ? 'Task details' : 'Create task'}</h2>
            </div>
            {task.id && <span className={`report-status ${form.status.toLowerCase().replace(/\s+/g, '-')}`}>{form.status}</span>}
          </div>

          {isManager ? (
            <>
              <label>Title
                <input autoFocus maxLength={120} required {...bind('title')} />
              </label>
              <label>Description
                <textarea rows="3" maxLength={5000} {...bind('description')} />
              </label>
              <div className="task-fields-grid">
                <label>Status
                  <select {...bind('status')}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
                </label>
                <label>Priority
                  <select {...bind('priority')}>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select>
                </label>
                <label>Start date
                  <input type="date" {...bind('startDate')} />
                </label>
                <label>Due date
                  <input type="date" {...bind('dueDate')} />
                </label>
                <label>Project (optional)
                  <input maxLength={100} {...bind('project')} />
                </label>
                <label>Assign employee
                  <input
                    type="search"
                    list={`employee-suggestions-${task.id || 'new'}`}
                    autoComplete="off"
                    aria-label="Search employee by username"
                    aria-autocomplete="list"
                    placeholder={loadingEmployees ? 'Loading employees…' : 'Search username or choose below'}
                    disabled={loadingEmployees || Boolean(employeeError)}
                    required
                    {...bind('assigneeUsername')}
                  />
                  <datalist id={`employee-suggestions-${task.id || 'new'}`}>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.username}>{employee.name} · {employee.department}</option>
                    ))}
                  </datalist>
                  {employeeError && <small className="error" role="alert">{employeeError}</small>}
                  {!employeeError && form.assigneeUsername && !employees.some((employee) => employee.username === form.assigneeUsername.trim().toLowerCase()) && (
                    <small className="muted">Choose a username from the suggestions.</small>
                  )}
                </label>
              </div>
              {task.id && (
                <div className="task-progress-readonly">
                  <div><span>Employee progress</span><strong>{form.progress}%</strong></div>
                  <progress max="100" value={form.progress} aria-label="Employee task progress" />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="task-readonly-fields">
                <label>Title<input value={form.title} readOnly /></label>
                <label>Description<textarea value={form.description || 'No description provided.'} rows="3" readOnly /></label>
                <div className="task-fields-grid">
                  <label>Priority<input value={form.priority} readOnly /></label>
                  <label>Start date<input value={displayDate(form.startDate)} readOnly /></label>
                  <label>Due date<input value={displayDate(form.dueDate)} readOnly /></label>
                  <label>Project<input value={form.project || 'No project'} readOnly /></label>
                </div>
              </div>
              <div className="task-fields-grid employee-task-controls">
                <label>Status
                  <select
                    value={form.status}
                    onChange={(event) => {
                      const status = event.target.value;
                      setForm((current) => ({
                        ...current,
                        status,
                        ...(status === 'Done' ? { progress: 100 } : current.status === 'Done' ? { progress: 0 } : {}),
                      }));
                    }}
                  >
                    {STATUSES.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label>Progress (%)
                  <input type="number" min="0" max="100" step="1" required {...bind('progress')} />
                </label>
              </div>
            </>
          )}

          {task.id && (
            <section className="task-assignment-info" aria-label="Assignment information">
              <strong>Assignment</strong>
              <span>{isManager
                ? `Assigned to ${task.assigneeName || task.assigneeUsername || 'employee'}${task.assigneeUsername ? ` (@${task.assigneeUsername})` : ''}`
                : 'Assigned to you'}</span>
              <span>Assigned {displayDate(task.createdAt)}</span>
              {assignmentEvent?.actorName && <span>Assigned by {assignmentEvent.actorName}</span>}
            </section>
          )}

          {error && <p role="alert" className="error task-form-error">{error}</p>}
          <div className="task-form-actions">
            {isManager && task.id && (confirm
              ? <button type="button" className="danger" disabled={busy} onClick={() => finish(() => actions.remove(task.id))}>Confirm delete</button>
              : <button type="button" className="danger" disabled={busy} onClick={() => setConfirm(true)}>Delete task</button>)}
            <button type="button" onClick={onClose} disabled={busy || commentBusy}>Close</button>
            <button className="primary" disabled={busy || commentBusy || (isManager && (loadingEmployees || Boolean(employeeError)))}>
              {busy ? 'Saving…' : isManager ? (task.id ? 'Save changes' : 'Create task') : 'Save progress'}
            </button>
          </div>
        </form>

        {task.id && (
          <div className="task-history-panel">
            <section className="task-history-section">
              <div className="section-heading"><h3>Work comments</h3></div>
              {comments.length ? (
                <ul className="task-comments">{comments.map((event) => (
                  <li key={event.id}>
                    <div><strong>{event.actorName}</strong><time>{displayDateTime(event.createdAt)}</time></div>
                    <p>{event.details}</p>
                  </li>
                ))}</ul>
              ) : <p className="muted task-history-empty">No work comments yet.</p>}
              <form className="task-comment-form" onSubmit={addComment}>
                <label htmlFor="task-comment">Add a work comment</label>
                <textarea id="task-comment" rows="2" maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Share a progress update…" />
                <button type="submit" disabled={commentBusy || busy || !comment.trim()}>{commentBusy ? 'Posting…' : 'Post comment'}</button>
              </form>
            </section>

            <section className="task-history-section">
              <div className="section-heading"><h3>Task history</h3></div>
              {events.length ? (
                <ol className="task-history-list">{events.map((event) => (
                  <li key={event.id}>
                    <span className="task-history-dot" />
                    <div>
                      <strong>{event.action === 'created' ? 'Task assigned' : event.action === 'assignment' ? 'Assignment changed' : event.action === 'status' ? 'Status updated' : event.action === 'progress' ? 'Progress updated' : 'Task details updated'}</strong>
                      <p>{event.details}</p>
                      <small>{event.actorName} · {displayDateTime(event.createdAt)}</small>
                    </div>
                  </li>
                ))}</ol>
              ) : <p className="muted task-history-empty">No updates recorded yet.</p>}
            </section>
          </div>
        )}
      </div>
    </dialog>
  );
}
