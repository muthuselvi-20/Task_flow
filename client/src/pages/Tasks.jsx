import { useState } from 'react';
import TaskList from '../components/TaskList';
import { PRIORITIES, STATUSES } from '../components/TaskForm';
import { day } from '../services/taskService';

const blank = { status: '', priority: '', project: '', due: '', sort: 'dueDate' };

export default function Tasks({ tasks, actions, query, view, user }) {
  const [f, setF] = useState(blank);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const date = (t) => t.dueDate?.slice(0, 10) || '';
  const projects = [...new Set(tasks.map((t) => t.project).filter(Boolean))];
  const shown = tasks.filter((t) =>
    (view !== 'upcoming' || (t.status !== 'Done' && date(t) > day())) &&
    (view !== 'completed' || t.status === 'Done') &&
    (!f.status || t.status === f.status) &&
    (!f.priority || t.priority === f.priority) &&
    (!f.project || t.project === f.project) &&
    (!f.due || (f.due === 'today' ? date(t) === day() : date(t) && date(t) < day() && t.status !== 'Done')) &&
    `${t.title} ${t.description ?? ''}`.toLowerCase().includes(query.toLowerCase())
  ).sort((a, b) => f.sort === 'priority' ? PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority)
    : f.sort === 'title' ? a.title.localeCompare(b.title) : (date(a) || '9999').localeCompare(date(b) || '9999'));
  const select = (key, label, options) => (
    <select aria-label={label} value={f[key]} onChange={set(key)}>
      <option value="">{label}</option>{options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  return (
    <>
      <div className="filters">
        {select('status', 'All statuses', STATUSES)}
        {select('priority', 'All priorities', PRIORITIES)}
        {select('project', 'All projects', projects)}
        <select aria-label="Due date filter" value={f.due} onChange={set('due')}><option value="">Any due date</option><option value="today">Due today</option><option value="overdue">Overdue</option></select>
        <select aria-label="Sort by" value={f.sort} onChange={set('sort')}><option value="dueDate">Sort: due date</option><option value="priority">Sort: priority</option><option value="title">Sort: title</option></select>
        <button onClick={() => setF(blank)}>Clear filters</button>
      </div>
      <TaskList
        tasks={shown}
        actions={actions}
        empty={`${user.role === 'manager' ? 'No tasks match.' : 'No assigned tasks match.'} Clear the search or filters${user.role === 'manager' ? ', or create a task' : ''}.`}
      />
    </>
  );
}
