import TaskList from '../components/TaskList';
import { day } from '../services/taskService';
import { PRIORITIES } from '../utils/taskUtils';

const todayLabel = new Date().toLocaleDateString('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export default function Dashboard({ tasks, actions }) {
  const open = tasks.filter((t) => t.status !== 'Done');
  const done = tasks.length - open.length;
  const due = (t) => t.dueDate?.slice(0, 10);
  const stats = [['Total', tasks.length], ['Overdue', open.filter((t) => due(t) && due(t) < day()).length], ['Due today', open.filter((t) => due(t) === day()).length], ['Completed', done]];
  const soon = open.filter((t) => due(t) && due(t) <= day(7)).sort((a, b) => due(a).localeCompare(due(b)));
  return (
    <>
      <p>{todayLabel}</p>
      <dl className="stats">{stats.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
      <label>{done} of {tasks.length} tasks complete<progress value={done} max={tasks.length || 1} /></label>
      <h2>Open tasks by priority</h2>
      <p className="breakdown">{PRIORITIES.map((p) => <span key={p}>{p}: {open.filter((t) => t.priority === p).length}</span>)}</p>
      <h2>Overdue and due in 7 days</h2>
      <TaskList tasks={soon} actions={actions} empty="Nothing is due this week." />
    </>
  );
}
