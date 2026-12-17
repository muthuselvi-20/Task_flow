import { Check, Circle } from 'lucide-react';

export const formatDate = (d) => d ? new Date(`${d.slice(0, 10)}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No due date';

export default function TaskList({ tasks, actions, empty = 'No tasks here yet. Add one with New task.' }) {
  if (!tasks.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="list">{tasks.map((t) => {
      const done = t.status === 'Done';
      const details = [t.project || 'No project', t.assigneeName && `Assigned to ${t.assigneeName}`].filter(Boolean).join(' · ');
      return (
        <li key={t.id} className={`${t.priority?.toLowerCase()} ${done ? 'done' : ''}`}>
          <button className="icon" aria-label={`${done ? 'Reopen' : 'Complete'} ${t.title}`}
            onClick={() => actions.save({ ...t, status: done ? 'Todo' : 'Done' })}>{done ? <Check size={18} /> : <Circle size={18} />}</button>
          <button className="title" onClick={() => actions.open(t)}>{t.title}<small>{details}</small></button>
          <span>{t.status}</span><span>{t.priority}</span><span>{formatDate(t.dueDate)}</span>
        </li>
      );
    })}</ul>
  );
}
