import { Check, Circle } from 'lucide-react';

export const formatDate = (d) => d ? new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set';

export default function TaskList({ tasks, actions, empty = 'No tasks here yet.' }) {
  if (!tasks.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="list task-list">{tasks.map((t) => {
      const done = t.status === 'Done';
      const details = [t.project || 'No project', t.assigneeName && `Assigned to ${t.assigneeName}`].filter(Boolean).join(' · ');
      return (
        <li key={t.id} className={`${t.priority?.toLowerCase()} ${done ? 'done' : ''}`}>
          <button className="icon" aria-label={`${done ? 'Reopen' : 'Complete'} ${t.title}`}
            onClick={() => actions.save({ id: t.id, status: done ? 'Todo' : 'Done', progress: done ? 0 : 100 })}>{done ? <Check size={18} /> : <Circle size={18} />}</button>
          <div className="task-list-summary">
            <button className="title" onClick={() => actions.open(t)}>{t.title}<small>{details}</small></button>
            <div className="task-list-meta">
              <span className={`report-status ${t.status.toLowerCase().replace(/\s+/g, '-')}`}>{t.status}</span>
              <span className={`task-priority ${t.priority?.toLowerCase()}`}>{t.priority}</span>
              <span>Start: {formatDate(t.startDate)}</span>
              <span>Due: {formatDate(t.dueDate)}</span>
            </div>
            <div className="task-list-progress">
              <span>{t.progress ?? (done ? 100 : 0)}% complete</span>
              <progress max="100" value={t.progress ?? (done ? 100 : 0)} aria-label={`${t.title} progress`} />
            </div>
          </div>
        </li>
      );
    })}</ul>
  );
}
