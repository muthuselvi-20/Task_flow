import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';

const {
  app,
  recordTaskEvent,
  reportFilters,
  requireManager,
  validateEmployee,
  validateTask,
} = await import('../index.js');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test('health endpoint reports database disconnection when tests run without MongoDB', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { status: 'unavailable', database: 'disconnected' });
});

test('protected API routes reject unauthenticated requests before accessing the database', async () => {
  const paths = [
    ['/api/auth/me', 'GET'],
    ['/api/profile', 'PATCH'],
    ['/api/profile/password', 'PUT'],
    ['/api/reports/employees', 'GET'],
    ['/api/reports/employees', 'POST'],
    ['/api/reports/employees/507f1f77bcf86cd799439011', 'DELETE'],
    ['/api/reports/analytics', 'GET'],
    ['/api/tasks', 'GET'],
    ['/api/tasks', 'POST'],
    ['/api/tasks/507f1f77bcf86cd799439011', 'PUT'],
    ['/api/tasks/507f1f77bcf86cd799439011/comments', 'POST'],
    ['/api/tasks/507f1f77bcf86cd799439011', 'DELETE'],
    ['/api/work-updates', 'GET'],
    ['/api/work-updates', 'POST'],
  ];

  for (const [path, method] of paths) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: ['POST', 'PUT', 'PATCH'].includes(method) ? '{}' : undefined,
    });
    assert.equal(response.status, 401, `${method} ${path} should require authentication`);
    assert.deepEqual(await response.json(), { error: 'Please sign in to continue.' });
  }
});

test('invalid session cookies are rejected by protected routes', async () => {
  const response = await fetch(`${baseUrl}/api/tasks`, {
    headers: { cookie: 'taskflow_session=invalid-token' },
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'Please sign in to continue.' });
});

test('unknown endpoints return not found', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  assert.equal(response.status, 404);
});

test('task validation accepts normalized task data and enforces completion progress', () => {
  const result = validateTask({
    title: '  Ship release  ',
    status: 'Done',
    priority: 'High',
    startDate: '2026-02-28',
    dueDate: '2026-03-01',
    progress: 10,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.task.title, 'Ship release');
  assert.equal(result.task.progress, 100);
});

test('task validation rejects malformed dates, reversed ranges, and invalid progress', () => {
  assert.equal(validateTask({ title: 'Invalid day', startDate: '2026-02-30' }).error, 'Start date is invalid.');
  assert.equal(validateTask({ title: 'Reversed', startDate: '2026-04-02', dueDate: '2026-04-01' }).error, 'Start date must be on or before the due date.');
  assert.equal(validateTask({ title: 'Fractional', progress: 12.5 }).error, 'Progress must be a whole number from 0 to 100.');
  assert.equal(validateTask({ title: 'Too long', description: 'x'.repeat(5001) }).error, 'Description must be 5000 characters or fewer.');
  assert.equal(validateTask({ title: 'Bad status', status: 'Blocked' }).error, 'Task status is invalid.');
});

test('employee validation normalizes usernames and enforces identity and password requirements', () => {
  const result = validateEmployee({
    username: ' Jane.Doe ',
    name: ' Jane Doe ',
    department: ' Engineering ',
    password: 'a-strong-password',
  });
  assert.equal(result.error, undefined);
  assert.equal(result.employee.username, 'jane.doe');
  assert.equal(result.employee.name, 'Jane Doe');
  assert.equal(validateEmployee({ username: 'x', name: 'Jane', department: 'Engineering', password: 'short' }).error.length > 0, true);
  assert.equal(validateEmployee({ username: 'jane', name: '', department: 'Engineering', password: 'a-strong-password' }).error, 'Name and department are required.');
});

test('report filters validate date ranges and scope employee reports to their owner', async () => {
  const invalidDate = await reportFilters({ from: '2026-02-30' }, { role: 'employee' });
  assert.equal(invalidDate.error, 'Start date is not a valid date.');

  const reversed = await reportFilters({ from: '2026-03-02', to: '2026-03-01' }, { role: 'employee' });
  assert.equal(reversed.error, 'Start date must be on or before end date.');

  const user = { role: 'employee', _id: 'employee-id' };
  const result = await reportFilters({
    from: '2026-03-01',
    to: '2026-03-02',
    status: 'Done',
    priority: 'High',
  }, user);
  assert.deepEqual(result.taskMatch.owner, user._id);
  assert.equal(result.taskMatch.status, 'Done');
  assert.equal(result.taskMatch.priority, 'High');
  assert.equal(result.taskMatch.createdAt.$lt.toISOString(), '2026-03-03T00:00:00.000Z');
  assert.deepEqual(result.filters, { from: '2026-03-01', to: '2026-03-02', employee: '', status: 'Done', priority: 'High' });
});

test('manager authorization rejects employees and permits managers', () => {
  let statusCode;
  let responseBody;
  let nextCalled = false;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  requireManager({ user: { role: 'employee' } }, response, () => { nextCalled = true; });
  assert.equal(statusCode, 403);
  assert.deepEqual(responseBody, { error: 'Manager access is required.' });
  assert.equal(nextCalled, false);

  requireManager({ user: { role: 'manager' } }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('task history retains only the latest 100 events', () => {
  const actor = { _id: 'actor-id', name: 'Test User' };
  const task = { history: [] };
  for (let index = 0; index < 105; index += 1) {
    recordTaskEvent(task, actor, 'comment', `Event ${index}`);
  }
  assert.equal(task.history.length, 100);
  assert.equal(task.history[0].details, 'Event 5');
  assert.equal(task.history.at(-1).details, 'Event 104');
});
