import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let vite;
let api;
let taskService;
let authService;
let reportService;
let taskUtils;
let TaskList;
let TaskForm;
let Tasks;
let Dashboard;
let EmployeeCard;
let Chatbot;
let Login;
let Employees;
let Profile;
let Reports;
let App;
const requests = [];
let responseForRequest = () => ({});

before(async () => {
  vite = await createServer({
    configFile: false,
    root: clientRoot,
    plugins: [],
    server: { middlewareMode: true },
    appType: 'custom',
  });
  const [apiModule, taskModule, authModule, reportModule, utilsModule, taskListModule, taskFormModule, tasksModule, dashboardModule, employeeCardModule, chatbotModule, loginModule, employeesModule, profileModule, reportsModule, appModule] = await Promise.all([
    vite.ssrLoadModule('/src/services/api.js'),
    vite.ssrLoadModule('/src/services/taskService.js'),
    vite.ssrLoadModule('/src/services/authService.js'),
    vite.ssrLoadModule('/src/services/reportService.js'),
    vite.ssrLoadModule('/src/utils/taskUtils.js'),
    vite.ssrLoadModule('/src/components/TaskList.jsx'),
    vite.ssrLoadModule('/src/components/TaskForm.jsx'),
    vite.ssrLoadModule('/src/pages/Tasks.jsx'),
    vite.ssrLoadModule('/src/pages/Dashboard.jsx'),
    vite.ssrLoadModule('/src/components/EmployeeCard.jsx'),
    vite.ssrLoadModule('/src/components/Chatbot.jsx'),
    vite.ssrLoadModule('/src/pages/Login.jsx'),
    vite.ssrLoadModule('/src/pages/Employees.jsx'),
    vite.ssrLoadModule('/src/pages/Profile.jsx'),
    vite.ssrLoadModule('/src/pages/Reports.jsx'),
    vite.ssrLoadModule('/src/App.jsx'),
  ]);
  api = apiModule.default;
  taskService = taskModule;
  authService = authModule;
  reportService = reportModule;
  taskUtils = utilsModule;
  TaskList = taskListModule.default;
  TaskForm = taskFormModule.default;
  Tasks = tasksModule.default;
  Dashboard = dashboardModule.default;
  EmployeeCard = employeeCardModule.default;
  Chatbot = chatbotModule.default;
  Login = loginModule.default;
  Employees = employeesModule.default;
  Profile = profileModule.default;
  Reports = reportsModule.default;
  App = appModule.default;
});

after(async () => {
  await vite?.close();
});

beforeEach(() => {
  requests.length = 0;
  responseForRequest = () => ({});
  api.defaults.adapter = async (config) => {
    requests.push(config);
    return {
      data: responseForRequest(config),
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  };
});

function installStorage(initial = {}) {
  const entries = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: (key) => entries.delete(key),
  };
  return entries;
}

function render(element) {
  return renderToStaticMarkup(React.createElement(element.component, element.props));
}

function renderInRouter(Component, props, route = '/') {
  return renderToStaticMarkup(React.createElement(
    MemoryRouter,
    { initialEntries: [route] },
    React.createElement(Component, props),
  ));
}

const employee = { id: 'employee-1', username: 'jane', name: 'Jane Doe', department: 'Engineering', role: 'employee' };
const task = {
  id: 'task-1',
  title: 'Review release notes',
  description: 'Check the release notes.',
  status: 'Todo',
  priority: 'High',
  startDate: '2026-01-10',
  dueDate: '2026-01-12',
  progress: 25,
  project: 'Website',
  assigneeName: 'Jane Doe',
  history: [],
};
const actions = { save: async () => true, remove: async () => true, comment: async () => task, open: () => {} };

test('task utilities expose the expected status and priority choices and format missing dates', () => {
  assert.deepEqual(taskUtils.STATUSES, ['Todo', 'In Progress', 'Review', 'Done']);
  assert.deepEqual(taskUtils.PRIORITIES, ['Low', 'Medium', 'High', 'Urgent']);
  assert.equal(taskUtils.formatDate(''), 'Not set');
  assert.match(taskUtils.formatDate('2026-01-12'), /12/);
});

test('task service normalizes database task IDs and uses the expected CRUD endpoints', async () => {
  const savedTask = { ...task, _id: 'task-1' };
  responseForRequest = (config) => {
    if (config.method === 'get' && config.url === '/api/tasks') return [savedTask];
    if (config.method === 'post' && config.url === '/api/tasks') return savedTask;
    if (config.method === 'put' && config.url === '/api/tasks/task-1') return savedTask;
    if (config.url === '/api/tasks/task-1/comments') return savedTask;
    return {};
  };
  installStorage();

  assert.equal((await taskService.list())[0].id, 'task-1');
  assert.equal((await taskService.save({ title: task.title })).id, 'task-1');
  assert.equal((await taskService.save({ ...task, id: task.id })).id, 'task-1');
  assert.equal((await taskService.addComment(task.id, 'Started work')).id, 'task-1');
  await taskService.remove(task.id);

  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', '/api/tasks'],
    ['post', '/api/tasks'],
    ['put', '/api/tasks/task-1'],
    ['post', '/api/tasks/task-1/comments'],
    ['delete', '/api/tasks/task-1'],
  ]);
});

test('auth service checks database health before login and returns the signed-in user', async () => {
  responseForRequest = (config) => config.url === '/api/health'
    ? { database: 'connected' }
    : { user: employee };

  assert.deepEqual(await authService.login('jane', 'secret'), employee);
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', '/api/health'],
    ['post', '/api/auth/login'],
  ]);
});

test('auth service refuses login when the database health check is unavailable', async () => {
  responseForRequest = () => ({ database: 'disconnected' });

  await assert.rejects(
    authService.login('jane', 'secret'),
    /database connection is unavailable/i,
  );
  assert.equal(requests.length, 1);
});

test('auth and profile services use their expected API paths and payloads', async () => {
  responseForRequest = (config) => {
    if (config.url === '/api/auth/me' || config.url === '/api/profile') return { user: employee };
    if (config.url === '/api/reports/employees' && config.method === 'post') return { employee };
    if (config.url === '/api/reports/employees') return { employees: [employee] };
    if (config.url === '/api/reports/employees/employee-1') return { employeeId: employee.id };
    if (config.url === '/api/work-updates' && config.method === 'get') return { updates: [] };
    return { message: 'Password updated.' };
  };

  assert.deepEqual(await authService.currentUser(), employee);
  assert.deepEqual(await authService.updateProfile({ name: 'Jane Doe' }), employee);
  assert.deepEqual(await authService.changePassword('old', 'new'), { message: 'Password updated.' });
  assert.deepEqual(await authService.listEmployees(), [employee]);
  assert.deepEqual(await authService.createEmployee(employee), employee);
  assert.deepEqual(await authService.deleteEmployee(employee.id), { employeeId: employee.id });
  await authService.reportWorking(task.id);
  assert.deepEqual(await authService.listWorkUpdates(), []);
  await authService.logout();
  assert.deepEqual(requests.map(({ url }) => url), [
    '/api/auth/me',
    '/api/profile',
    '/api/profile/password',
    '/api/reports/employees',
    '/api/reports/employees',
    '/api/reports/employees/employee-1',
    '/api/work-updates',
    '/api/work-updates',
    '/api/auth/logout',
  ]);
});

test('report service excludes empty filters and passes the selected filters', async () => {
  responseForRequest = () => ({ totals: { all: 1 } });

  assert.deepEqual(await reportService.getAnalytics({ from: '2026-01-01', to: '', employee: 'jane', status: '' }), { totals: { all: 1 } });
  assert.deepEqual(requests[0].params, { from: '2026-01-01', employee: 'jane' });
});

test('TaskList renders empty state, task details, progress, and completion actions', () => {
  const empty = render({ component: TaskList, props: { tasks: [], actions } });
  assert.match(empty, /No tasks here yet\./);

  const markup = render({ component: TaskList, props: { tasks: [task], actions } });
  assert.match(markup, /Review release notes/);
  assert.match(markup, /Assigned to Jane Doe/);
  assert.match(markup, /25% complete/);
  assert.match(markup, /Complete Review release notes/);
});

test('Tasks page renders filters and applies the search query to visible results', () => {
  const markup = render({ component: Tasks, props: { tasks: [task], actions, query: 'release', view: 'all', user: employee } });
  assert.match(markup, /All statuses/);
  assert.match(markup, /All priorities/);
  assert.match(markup, /Review release notes/);

  const noMatch = render({ component: Tasks, props: { tasks: [task], actions, query: 'missing', view: 'all', user: employee } });
  assert.match(noMatch, /No assigned tasks match/);
});

test('Dashboard renders task totals, completion progress, and priority breakdown', () => {
  const markup = render({ component: Dashboard, props: { tasks: [task, { ...task, id: 'task-2', title: 'Finished', status: 'Done', progress: 100 }], actions } });
  assert.match(markup, /Total/);
  assert.match(markup, /Completed/);
  assert.match(markup, /1 of 2 tasks complete/);
  assert.match(markup, /High: 1/);
});

test('TaskForm renders manager task fields and employee progress controls', () => {
  const managerMarkup = render({
    component: TaskForm,
    props: { task: { title: '', status: 'Todo', priority: 'Medium' }, actions, onClose: () => {}, user: { ...employee, role: 'manager' } },
  });
  assert.match(managerMarkup, /Create task/);
  assert.match(managerMarkup, /Assign employee/);
  assert.match(managerMarkup, /Start date/);

  const employeeMarkup = render({
    component: TaskForm,
    props: { task, actions, onClose: () => {}, user: employee },
  });
  assert.match(employeeMarkup, /employee-task-controls/);
  assert.match(employeeMarkup, /Progress \(%\)/);
});

test('EmployeeCard renders account details and an accessible delete action', () => {
  const markup = render({
    component: EmployeeCard,
    props: { employee, onDelete: () => {}, deleteDisabled: true },
  });
  assert.match(markup, /Jane Doe/);
  assert.match(markup, /Engineering/);
  assert.match(markup, /Delete Jane Doe/);
  assert.match(markup, /disabled=""/);
});

test('Chatbot starts with an accessible launch button and assistant image', () => {
  const markup = render({ component: Chatbot, props: { tasks: [task] } });
  assert.match(markup, /Open task assistant/);
  assert.match(markup, /task-assistant-bot\.png/);
});

test('Login page renders labeled credentials and initial errors', () => {
  const markup = render({ component: Login, props: { onLogin: () => {}, initialError: 'Session expired.' } });
  assert.match(markup, /Username/);
  assert.match(markup, /Password/);
  assert.match(markup, /Session expired\./);
});

test('Employee management and reports pages render initial loading states and role-aware filters', () => {
  const employeesMarkup = render({ component: Employees, props: {} });
  assert.match(employeesMarkup, /Create employee account/);
  assert.match(employeesMarkup, /Loading employees/);

  const managerReports = render({ component: Reports, props: { user: { ...employee, role: 'manager' } } });
  assert.match(managerReports, /TEAM OVERVIEW/);
  assert.match(managerReports, /Employee/);
  assert.match(managerReports, /Loading report data/);

  const employeeReports = render({ component: Reports, props: { user: employee } });
  assert.match(employeeReports, /PERSONAL OVERVIEW/);
  assert.doesNotMatch(employeeReports, /All employees/);
});

test('Profile page displays profile details and employee password controls', () => {
  const markup = render({ component: Profile, props: { user: employee, onUserUpdated: () => {} } });
  assert.match(markup, /Personal details/);
  assert.match(markup, /Jane Doe/);
  assert.match(markup, /Change password/);
});

test('App routes unauthenticated users to the login form', () => {
  const markup = renderInRouter(App, {}, '/login');
  assert.match(markup, /TaskFlow/);
  assert.match(markup, /Sign in/);
});
