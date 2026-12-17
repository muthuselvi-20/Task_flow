import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Filter,
  ListTodo,
} from 'lucide-react';
import * as authService from '../services/authService';
import * as reportService from '../services/reportService';

const emptyFilters = { from: '', to: '', employee: '', status: '', priority: '' };
const statuses = ['Todo', 'In Progress', 'Review', 'Done'];
const priorities = ['Low', 'Medium', 'High', 'Urgent'];
const statusColors = { Todo: '#91a2ae', 'In Progress': '#548fc1', Review: '#d09a42', Done: '#3e9a70' };
const priorityColors = { Low: '#76a887', Medium: '#528cc2', High: '#d18b3c', Urgent: '#c85c54' };

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function MetricCard({ label, value, icon: Icon, tone = '' }) {
  return (
    <article className={`report-metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <Icon size={18} aria-hidden="true" />
    </article>
  );
}

function DistributionChart({ title, items, colors }) {
  const maximum = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="panel report-chart">
      <h3>{title}</h3>
      {items.length ? (
        <ul className="distribution-list">
          {items.map((item) => (
            <li key={item.label}>
              <div><span>{item.label}</span><strong>{item.count}</strong></div>
              <span className="distribution-track">
                <i style={{ width: `${(item.count / maximum) * 100}%`, backgroundColor: colors[item.label] }} />
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No tasks match these filters.</p>}
    </section>
  );
}

function StatusPieChart({ items, colors }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const slices = total ? items.reduce((result, item) => {
    const start = result.angle;
    const end = start + (item.count / total) * 360;
    return {
      angle: end,
      stops: item.count ? [...result.stops, `${colors[item.label]} ${start}deg ${end}deg`] : result.stops,
    };
  }, { angle: 0, stops: [] }).stops : [];

  return (
    <section className="panel report-chart">
      <h3>Task status</h3>
      {total ? (
        <div className="status-pie-layout">
          <div
            className="status-pie"
            style={{ background: `conic-gradient(${slices.join(', ')})` }}
            role="img"
            aria-label={`Task status: ${items.filter((item) => item.count).map((item) => `${item.label} ${item.count}`).join(', ')}`}
          >
            <span><strong>{total}</strong><small>tasks</small></span>
          </div>
          <ul className="pie-legend">
            {items.map((item) => (
              <li key={item.label}>
                <span><i style={{ backgroundColor: colors[item.label] }} />{item.label}</span>
                <strong>{item.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="empty">No tasks match these filters.</p>}
    </section>
  );
}

function EmployeePerformanceChart({ employees }) {
  const rankedEmployees = [...employees]
    .sort((a, b) => b.completionPercentage - a.completionPercentage
      || b.stats.completed - a.stats.completed
      || a.name.localeCompare(b.name))
    .slice(0, 10);

  return (
    <div className="employee-performance-chart">
      {rankedEmployees.length ? (
        <ol className="performance-bars">
          {rankedEmployees.map((employee) => {
            const completedEverything = employee.stats.total > 0
              && employee.stats.completed === employee.stats.total;
            return (
              <li key={employee.id} className={completedEverything ? 'all-complete' : ''}>
                <div className="performance-bar-heading">
                  <span><strong>{employee.name}</strong><small>{employee.username}</small></span>
                  <strong>{employee.completionPercentage}%</strong>
                </div>
                <span className="performance-bar-track">
                  <i style={{ width: `${employee.completionPercentage}%` }} />
                </span>
                <div className="performance-bar-caption">
                  <span>{employee.stats.completed} of {employee.stats.total} tasks completed</span>
                  <strong>{completedEverything ? 'Everything complete' : 'In progress'}</strong>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="empty">No employee performance data available.</p>}
      <p className="chart-caption">Showing up to 10 employees, ranked by completion rate. Employees with every assigned task complete are highlighted.</p>
    </div>
  );
}

function isoWeekKey(date) {
  const thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7);
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function completeTrendPoints(points, scale, endDate) {
  const anchor = endDate
    ? new Date(`${endDate}T00:00:00.000Z`)
    : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const periodCount = scale === 'daily' ? 14 : 12;
  const counts = new Map(points.map((point) => [point._id, point.count]));
  const dates = [];

  if (scale === 'daily') {
    for (let offset = periodCount - 1; offset >= 0; offset -= 1) {
      const date = new Date(anchor);
      date.setUTCDate(date.getUTCDate() - offset);
      dates.push(date);
    }
  } else if (scale === 'weekly') {
    const weekStart = new Date(anchor);
    weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
    for (let offset = periodCount - 1; offset >= 0; offset -= 1) {
      const date = new Date(weekStart);
      date.setUTCDate(date.getUTCDate() - offset * 7);
      dates.push(date);
    }
  } else {
    for (let offset = periodCount - 1; offset >= 0; offset -= 1) {
      dates.push(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - offset, 1)));
    }
  }

  return dates.map((date) => {
    const key = scale === 'daily'
      ? date.toISOString().slice(0, 10)
      : scale === 'weekly'
        ? isoWeekKey(date)
        : date.toISOString().slice(0, 7);
    return { _id: key, count: counts.get(key) || 0 };
  });
}

function TrendChart({ title, points, scale, endDate }) {
  const width = 620;
  const height = 220;
  const padding = { top: 20, right: 24, bottom: 40, left: 30 };
  const chartPoints = completeTrendPoints(points, scale, endDate);
  const maxValue = Math.max(1, ...chartPoints.map((point) => point.count));
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const coordinates = chartPoints.map((point, index) => ({
    ...point,
    x: padding.left + (index / (chartPoints.length - 1)) * plotWidth,
    y: padding.top + plotHeight - (point.count / maxValue) * plotHeight,
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
  const labelInterval = Math.ceil(coordinates.length / 6);

  return (
    <section className="panel report-chart trend-chart">
      <h3>{title}</h3>
      {points.length ? (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} task completions`}>
            <line x1={padding.left} y1={padding.top + plotHeight} x2={width - padding.right} y2={padding.top + plotHeight} className="trend-axis" />
            {coordinates.length > 1 && <polyline points={line} className="trend-line" />}
            {coordinates.map((point, index) => (
              <g key={point._id}>
                <circle cx={point.x} cy={point.y} r="5" className="trend-point"><title>{point._id}: {point.count} completed</title></circle>
                {(index === 0 || index === coordinates.length - 1 || index % labelInterval === 0) && (
                  <text x={point.x} y={height - 13} textAnchor="middle">
                    {scale === 'weekly'
                      ? point._id.slice(5)
                      : point._id.length === 10 ? point._id.slice(5) : point._id.slice(2)}
                  </text>
                )}
              </g>
            ))}
          </svg>
          <p className="chart-caption">Completed task count over time.</p>
        </>
      ) : <p className="empty">No completions in this period.</p>}
    </section>
  );
}

function TaskHistory({ tasks, manager }) {
  return (
    <section className="panel report-section">
      <div className="section-heading">
        <h2>{manager ? 'Task details' : 'Task history'}</h2>
        <small>{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</small>
      </div>
      {tasks.length ? (
        <div className="report-table-scroll">
          <table className="report-table">
            <thead><tr>
              <th>Task</th>
              {manager && <th>Employee</th>}
              <th>Status</th>
              <th>Priority</th>
              <th>Assigned</th>
              <th>Deadline</th>
              <th>Completed</th>
            </tr></thead>
            <tbody>{tasks.map((task) => (
              <tr key={task.id}>
                <td><strong>{task.title}</strong>{task.project && <small>{task.project}</small>}</td>
                {manager && <td>{task.assigneeName ? `${task.assigneeName} (${task.assigneeUsername})` : '—'}</td>}
                <td><span className={`report-status ${task.status.toLowerCase().replace(/\s+/g, '-')}`}>{task.status}</span></td>
                <td>{task.priority}</td>
                <td>{formatDate(task.assignedDate)}</td>
                <td>{formatDate(task.dueDate)}</td>
                <td>{formatDate(task.completionDate)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="empty">No tasks match these filters.</p>}
    </section>
  );
}

function ActivityFeed({ activity, manager }) {
  return (
    <section className="panel report-section">
      <div className="section-heading">
        <h2>Recent activity</h2>
        <Activity size={18} aria-hidden="true" />
      </div>
      {activity.length ? (
        <ul className="report-activity">{activity.map((item) => (
          <li key={item.id}>
            <span className="activity-marker" />
            <div>
              <strong>{manager ? item.employeeName : item.taskTitle}</strong>
              <p>{item.message}</p>
              <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
            </div>
          </li>
        ))}</ul>
      ) : <p className="empty">No task updates in this period.</p>}
    </section>
  );
}

function DeadlineGroup({ title, tasks, tone }) {
  return (
    <section className={`deadline-group ${tone}`}>
      <h3>{title}<span>{tasks.length}</span></h3>
      {tasks.length ? (
        <ul>{tasks.map((task) => (
          <li key={task.id}>
            <strong>{task.title}</strong>
            <span>{task.status} · {task.priority}</span>
            <time dateTime={task.dueDate}>{formatDate(task.dueDate)}</time>
          </li>
        ))}</ul>
      ) : <p>No tasks.</p>}
    </section>
  );
}

function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function exportCsv(report, manager) {
  const rows = [
    ['Report', manager ? 'Manager task report' : 'Employee task report'],
    ['Date range', report.filters.from || 'All time', report.filters.to || 'Present'],
    [],
    ['Task statistics', 'Count'],
    ['Total', report.stats.total],
    ['Completed', report.stats.completed],
    ['Pending', report.stats.pending],
    ['In progress', report.stats.inProgress],
    ['Overdue', report.stats.overdue],
    ['Completion percentage', `${report.completionPercentage}%`],
    [],
  ];
  if (manager) {
    rows.push(['Employee performance'], ['Employee', 'Username', 'Assigned', 'Completed', 'Pending', 'Overdue', 'Completion %']);
    report.employeePerformance.forEach((employee) => rows.push([
      employee.name, employee.username, employee.stats.total, employee.stats.completed,
      employee.stats.pending, employee.stats.overdue, `${employee.completionPercentage}%`,
    ]));
  }
  rows.push(
    [],
    ['Task history'],
    ['Task', ...(manager ? ['Employee', 'Username'] : []), 'Status', 'Priority', 'Assigned', 'Deadline', 'Completed'],
  );
  report.taskHistory.forEach((task) => rows.push([
    task.title, ...(manager ? [task.assigneeName, task.assigneeUsername] : []),
    task.status, task.priority, task.assignedDate, task.dueDate, task.completionDate,
  ]));
  rows.push([], ['Recent activity'], ['Employee', 'Task', 'Update', 'Timestamp']);
  report.activity.forEach((item) => rows.push([
    item.employeeName, item.taskTitle, item.message, item.createdAt,
  ]));

  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${manager ? 'manager' : 'employee'}-task-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Reports({ user }) {
  const manager = user.role === 'manager';
  const [employees, setEmployees] = useState([]);
  const [draftFilters, setDraftFilters] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [report, setReport] = useState(null);
  const [trendScale, setTrendScale] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [employeeLoading, setEmployeeLoading] = useState(manager);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadReport = async () => {
      try {
        const data = await reportService.getAnalytics(filters);
        if (active) {
          setReport(data);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || requestError.message || 'Could not load reports.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadReport();
    const interval = window.setInterval(loadReport, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [filters]);

  useEffect(() => {
    if (!manager) return undefined;
    let active = true;
    authService.listEmployees().then((items) => {
      if (active) setEmployees(items);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error || requestError.message || 'Could not load employee details.');
    }).finally(() => {
      if (active) setEmployeeLoading(false);
    });
    return () => { active = false; };
  }, [manager]);

  function bindFilter(field) {
    return {
      value: draftFilters[field],
      onChange: (event) => setDraftFilters((current) => ({ ...current, [field]: event.target.value })),
    };
  }

  function applyFilters(event) {
    event.preventDefault();
    setLoading(true);
    setReport(null);
    setFilters({ ...draftFilters });
  }

  function clearFilters() {
    setDraftFilters(emptyFilters);
    setLoading(true);
    setReport(null);
    setFilters({ ...emptyFilters });
  }

  const statusItems = statuses.map((label) => ({
    label,
    count: report?.byStatus.find((item) => item._id === label)?.count || 0,
  }));
  const priorityItems = priorities.map((label) => ({
    label,
    count: report?.byPriority.find((item) => item._id === label)?.count || 0,
  }));
  const trends = report?.completionTrends?.[trendScale] || [];

  return (
    <section className="reports-page">
      <div className="reports-intro">
        <p className="eyebrow">{manager ? 'TEAM OVERVIEW' : 'PERSONAL OVERVIEW'}</p>
        <p className="muted">{manager
          ? 'Review task health, employee progress, and recent work updates.'
          : 'Your task progress, completion history, and upcoming deadlines in one place.'}</p>
      </div>

      <form className="report-filters panel" onSubmit={applyFilters}>
        <div className="report-filter-heading"><Filter size={17} /><strong>Filter report</strong></div>
        <label>From<input type="date" {...bindFilter('from')} /></label>
        <label>To<input type="date" {...bindFilter('to')} /></label>
        {manager && (
          <label>Employee
            <select {...bindFilter('employee')} disabled={employeeLoading}>
              <option value="">All employees</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.username} — {employee.name}</option>)}
            </select>
          </label>
        )}
        <label>Status<select {...bindFilter('status')}><option value="">All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label>Priority<select {...bindFilter('priority')}><option value="">All priorities</option>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
        <p className="report-filter-help">Date range filters assigned tasks and activity; completion trends use completion dates.</p>
        <div className="report-filter-actions">
          <button type="submit" className="primary" disabled={loading}><Filter size={15} />Apply</button>
          <button type="button" onClick={clearFilters}>Clear</button>
        </div>
      </form>

      {error && <p className="error report-message" role="alert">{error}</p>}
      {loading && !report && <p className="empty" role="status">Loading report data…</p>}
      {report && (
        <>
          <div className="report-section-heading">
            <h2>{manager ? 'Task statistics' : 'My statistics'}</h2>
            <button type="button" className="report-export" onClick={() => exportCsv(report, manager)}><Download size={16} />Download CSV</button>
          </div>
          <div className="report-metrics">
            <MetricCard label={manager ? 'Total tasks' : 'Total assigned'} value={report.stats.total} icon={ListTodo} />
            <MetricCard label="Completed" value={report.stats.completed} icon={CheckCircle2} tone="complete" />
            <MetricCard label="Pending" value={report.stats.pending} icon={Clock3} tone="pending" />
            <MetricCard label="In progress" value={report.stats.inProgress} icon={Activity} tone="progress" />
            <MetricCard label="Overdue" value={report.stats.overdue} icon={CalendarDays} tone="overdue" />
          </div>

          {!manager && (
            <section className="panel personal-performance">
              <div><span>My task completion</span><strong>{report.completionPercentage}%</strong></div>
              <progress max="100" value={report.completionPercentage} aria-label="Personal task completion percentage" />
              <small>{report.stats.completed} of {report.stats.total} assigned tasks completed</small>
            </section>
          )}

          <section className="report-section">
            <div className="report-section-heading">
              <h2>{manager ? 'Task analytics' : 'Progress charts'}</h2>
              <div className="trend-switch" aria-label="Completion trend grouping">
                {['daily', 'weekly', 'monthly'].map((scale) => (
                  <button key={scale} type="button" className={trendScale === scale ? 'active' : ''} onClick={() => setTrendScale(scale)}>
                    {scale[0].toUpperCase()}{scale.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className={`report-charts ${manager ? '' : 'employee-report-charts'}`}>
              {manager && <StatusPieChart items={statusItems} colors={statusColors} />}
              {manager && <DistributionChart title="Task priority" items={priorityItems} colors={priorityColors} />}
              <TrendChart
                title={`${trendScale[0].toUpperCase()}${trendScale.slice(1)} completions`}
                points={trends}
                scale={trendScale}
                endDate={filters.to}
              />
            </div>
          </section>

          {manager && (
            <section className="panel report-section">
              <div className="section-heading">
                <h2>Employee performance</h2>
                <small>{report.employeePerformance.length} employees</small>
              </div>
              <EmployeePerformanceChart employees={report.employeePerformance} />
              {report.employeePerformance.length ? (
                <div className="report-table-scroll">
                  <table className="report-table performance-table">
                    <thead><tr><th>Employee</th><th>Assigned</th><th>Completed</th><th>Pending</th><th>Overdue</th><th>Completion</th></tr></thead>
                    <tbody>{report.employeePerformance.map((employee) => (
                      <tr key={employee.id}>
                        <td><strong>{employee.name}</strong><small>{employee.username}</small></td>
                        <td>{employee.stats.total}</td>
                        <td>{employee.stats.completed}</td>
                        <td>{employee.stats.pending}</td>
                        <td>{employee.stats.overdue}</td>
                        <td><span className="performance-value">{employee.completionPercentage}%</span><progress max="100" value={employee.completionPercentage} aria-label={`${employee.name} completion`} /></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="empty">No employees match this report.</p>}
            </section>
          )}

          {!manager && (
            <section className="report-section">
              <div className="report-section-heading"><h2>Upcoming deadlines</h2></div>
              <div className="deadline-grid">
                <DeadlineGroup title="Due today" tasks={report.deadlines.today} tone="today" />
                <DeadlineGroup title="Approaching" tasks={report.deadlines.approaching} tone="approaching" />
                <DeadlineGroup title="Overdue" tasks={report.deadlines.overdue} tone="late" />
              </div>
            </section>
          )}

          <TaskHistory tasks={report.taskHistory} manager={manager} />
          <ActivityFeed activity={report.activity} manager={manager} />
        </>
      )}

    </section>
  );
}
