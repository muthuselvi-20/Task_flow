import cors from 'cors';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import createAuthRoutes from './routes/authRoutes.js';
import createEmployeeRoutes from './routes/employeeRoutes.js';
import createReportRoutes from './routes/reportRoutes.js';
import createTaskRoutes from './routes/taskRoutes.js';
import createWorkUpdateRoutes from './routes/workUpdateRoutes.js';

const app = express();
const port = Number(process.env.PORT) || 3001;
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';
const jwtSecret = process.env.JWT_SECRET;
const sessionCookie = 'taskflow_session';
const sessionDurationMs = 8 * 60 * 60 * 1000;
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: 'Too many sign-in attempts. Try again later.' },
});
const statuses = new Set(['Todo', 'In Progress', 'Review', 'Done']);
const priorities = new Set(['Low', 'Medium', 'High', 'Urgent']);
const roles = new Set(['manager', 'employee']);

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  department: { type: String, required: true, trim: true },
  role: { type: String, required: true, enum: [...roles] },
  contactNumber: { type: String, default: '', trim: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });
const User = mongoose.model('User', userSchema);

const taskHistorySchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actorName: { type: String, required: true },
  action: { type: String, enum: ['created', 'details', 'assignment', 'status', 'progress', 'comment'], required: true },
  details: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});
const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: [...statuses], default: 'Todo' },
  priority: { type: String, enum: [...priorities], default: 'Medium' },
  startDate: { type: String, default: '' },
  dueDate: { type: String, default: '' },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  project: { type: String, default: '' },
  labels: { type: [String], default: [] },
  completedAt: { type: Date, default: null },
  history: { type: [taskHistorySchema], default: [] },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
}, { timestamps: true });
const Task = mongoose.model('Task', taskSchema);

const workUpdateSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  employeeName: { type: String, required: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
  taskTitle: { type: String, required: true },
  message: { type: String, required: true },
}, { timestamps: true });
const WorkUpdate = mongoose.model('WorkUpdate', workUpdateSchema);

function validTaskDate(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function recordTaskEvent(task, actor, action, details) {
  if (!task.history) task.history = [];
  task.history.push({ actor: actor._id, actorName: actor.name, action, details });
  if (task.history.length > 100) task.history.splice(0, task.history.length - 100);
}

function validateTask(input, existing = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Request body must be an object.' };
  }
  if (Object.hasOwn(input, 'startDate') && typeof input.startDate !== 'string') {
    return { error: 'Start date must be a date string.' };
  }
  if (Object.hasOwn(input, 'dueDate') && typeof input.dueDate !== 'string') {
    return { error: 'Due date must be a date string.' };
  }

  const rawProgress = input.progress ?? existing.progress ?? 0;
  const task = {
    title: typeof input.title === 'string' ? input.title.trim() : existing.title,
    description: typeof input.description === 'string' ? input.description : existing.description || '',
    status: input.status ?? existing.status ?? 'Todo',
    priority: input.priority ?? existing.priority ?? 'Medium',
    startDate: typeof input.startDate === 'string' ? input.startDate : existing.startDate || '',
    dueDate: typeof input.dueDate === 'string' ? input.dueDate : existing.dueDate || '',
    progress: typeof rawProgress === 'number' ? rawProgress : Number(rawProgress),
    project: typeof input.project === 'string' ? input.project.trim() : existing.project || '',
    labels: Array.isArray(input.labels) ? input.labels : existing.labels || [],
  };

  if (!task.title) return { error: 'Task title is required.' };
  if (task.title.length > 120) return { error: 'Task title must be 120 characters or fewer.' };
  if (task.description.length > 5000) return { error: 'Description must be 5000 characters or fewer.' };
  if (!statuses.has(task.status)) return { error: 'Task status is invalid.' };
  if (!priorities.has(task.priority)) return { error: 'Task priority is invalid.' };
  if (!validTaskDate(task.startDate)) return { error: 'Start date is invalid.' };
  if (!validTaskDate(task.dueDate)) return { error: 'Due date is invalid.' };
  if (task.startDate && task.dueDate && task.startDate > task.dueDate) {
    return { error: 'Start date must be on or before the due date.' };
  }
  if (!Number.isInteger(task.progress) || task.progress < 0 || task.progress > 100) {
    return { error: 'Progress must be a whole number from 0 to 100.' };
  }
  if (task.project.length > 100) return { error: 'Project must be 100 characters or fewer.' };
  if (task.status === 'Done') task.progress = 100;
  else if (existing.status === 'Done' && !Object.hasOwn(input, 'progress')) task.progress = 0;
  return { task };
}

function serializeTask(task) {
  const record = task.toObject();
  const assignee = record.owner;
  return {
    id: record._id.toString(),
    assigneeId: assignee?.role === 'employee' ? assignee._id.toString() : '',
    assigneeName: assignee?.role === 'employee' ? assignee.name : '',
    assigneeUsername: assignee?.role === 'employee' ? assignee.username : '',
    title: record.title,
    description: record.description,
    status: record.status,
    priority: record.priority,
    startDate: record.startDate || '',
    dueDate: record.dueDate,
    progress: record.progress ?? 0,
    project: record.project,
    labels: record.labels,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    completedAt: record.completedAt?.toISOString() || null,
    history: (record.history || []).map((event) => ({
      id: event._id.toString(),
      actorName: event.actorName,
      action: event.action,
      details: event.details,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

function resolveTaskOwner(user, input, existing) {
  const body = input || {};
  if (user.role !== 'manager') {
    const requestedUsername = Object.hasOwn(body, 'assigneeUsername') ? body.assigneeUsername : '';
    if (typeof requestedUsername !== 'string' || (requestedUsername && requestedUsername !== user.username)) {
      return { error: 'Tasks can only be assigned to the signed-in user.' };
    }
    return { owner: existing?.owner || user._id };
  }

  if (!Object.hasOwn(body, 'assigneeUsername')) {
    return existing ? { owner: existing.owner } : { error: 'Select an employee by username.' };
  }
  if (typeof body.assigneeUsername !== 'string') return { error: 'Select a valid employee username.' };
  const username = body.assigneeUsername.trim().toLowerCase();
  if (!username) {
    const existingOwnerId = existing?.owner?.toString();
    return existingOwnerId === user._id.toString()
      ? { owner: existing.owner }
      : { error: 'Select an employee by username.' };
  }
  return User.findOne({ username, role: 'employee' }).select('_id').then((employee) => (
    employee ? { owner: employee._id } : { error: 'The selected username is not an employee.' }
  ));
}

function parseReportDate(value, label) {
  if (value === undefined || value === '') return { date: null };
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { error: `${label} must use YYYY-MM-DD format.` };
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return { error: `${label} is not a valid date.` };
  }
  return { date };
}

async function reportFilters(query, user) {
  const from = parseReportDate(query.from, 'Start date');
  if (from.error) return from;
  const to = parseReportDate(query.to, 'End date');
  if (to.error) return to;
  if (from.date && to.date && from.date > to.date) {
    return { error: 'Start date must be on or before end date.' };
  }
  if (query.status && !statuses.has(query.status)) return { error: 'Task status filter is invalid.' };
  if (query.priority && !priorities.has(query.priority)) return { error: 'Task priority filter is invalid.' };

  let employeeId = null;
  if (user.role === 'manager' && query.employee) {
    if (typeof query.employee !== 'string' || !mongoose.isValidObjectId(query.employee)) {
      return { error: 'Employee filter is invalid.' };
    }
    const employee = await User.findOne({ _id: query.employee, role: 'employee' }).select('_id');
    if (!employee) return { error: 'Selected employee was not found.' };
    employeeId = employee._id;
  }

  const taskMatch = {};
  if (user.role === 'employee') taskMatch.owner = user._id;
  else if (employeeId) taskMatch.owner = employeeId;
  if (from.date || to.date) {
    taskMatch.createdAt = {};
    if (from.date) taskMatch.createdAt.$gte = from.date;
    if (to.date) {
      const endExclusive = new Date(to.date);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      taskMatch.createdAt.$lt = endExclusive;
    }
  }
  if (query.status) taskMatch.status = query.status;
  if (query.priority) taskMatch.priority = query.priority;

  const activityMatch = {};
  if (user.role === 'employee') activityMatch.employee = user._id;
  else if (employeeId) activityMatch.employee = employeeId;
  if (from.date || to.date) {
    activityMatch.createdAt = {};
    if (from.date) activityMatch.createdAt.$gte = from.date;
    if (to.date) {
      const endExclusive = new Date(to.date);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      activityMatch.createdAt.$lt = endExclusive;
    }
  }

  return {
    filters: {
      from: query.from || '',
      to: query.to || '',
      employee: employeeId?.toString() || '',
      status: query.status || '',
      priority: query.priority || '',
    },
    taskMatch,
    taskConditions: {
      ...(taskMatch.createdAt ? { createdAt: taskMatch.createdAt } : {}),
      ...(taskMatch.status ? { status: taskMatch.status } : {}),
      ...(taskMatch.priority ? { priority: taskMatch.priority } : {}),
    },
    activityMatch,
    fromDate: from.date,
    toDate: to.date,
  };
}

function completionTrendStages(format, limit, fromDate, toDate) {
  const dateConditions = [{ $eq: ['$status', 'Done'] }];
  if (fromDate) dateConditions.push({ $gte: ['$_completionDate', fromDate] });
  if (toDate) {
    const endExclusive = new Date(toDate);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
    dateConditions.push({ $lt: ['$_completionDate', endExclusive] });
  }
  return [
    { $addFields: { _completionDate: { $ifNull: ['$completedAt', '$updatedAt'] } } },
    { $match: { $expr: { $and: dateConditions } } },
    {
      $group: {
        _id: { $dateToString: { format, date: '$_completionDate', timezone: 'UTC' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
    { $limit: limit },
    { $sort: { _id: 1 } },
  ];
}

function serializeReportTask(task) {
  return {
    id: task._id.toString(),
    title: task.title,
    status: task.status,
    priority: task.priority,
    project: task.project,
    assigneeName: task.owner?.name || '',
    assigneeUsername: task.owner?.username || '',
    dueDate: task.dueDate || '',
    assignedDate: task.createdAt.toISOString(),
    completionDate: task.completedAt?.toISOString()
      || (task.status === 'Done' ? task.updatedAt.toISOString() : null),
  };
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    name: user.name,
    department: user.department,
    role: user.role,
    contactNumber: user.contactNumber,
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
  };
}

async function requireAuth(req, res, next) {
  let claims;
  try {
    claims = jwt.verify(req.cookies[sessionCookie], jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }

  if (!claims.sub) return res.status(401).json({ error: 'Please sign in to continue.' });
  const user = await User.findById(claims.sub);
  if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
  req.user = user;
  return next();
}

function requireManager(req, res, next) {
  if (req.user.role !== 'manager') {
    return res.status(403).json({ error: 'Manager access is required.' });
  }
  return next();
}

function validateEmployee(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Request body must be an object.' };
  }
  const employee = {
    username: typeof input.username === 'string' ? input.username.trim().toLowerCase() : '',
    name: typeof input.name === 'string' ? input.name.trim() : '',
    department: typeof input.department === 'string' ? input.department.trim() : '',
    contactNumber: typeof input.contactNumber === 'string' ? input.contactNumber.trim() : '',
    password: typeof input.password === 'string' ? input.password : '',
  };
  if (!/^[a-z0-9._-]{3,30}$/.test(employee.username)) {
    return { error: 'Username must be 3–30 characters using letters, numbers, dots, underscores or hyphens.' };
  }
  if (!employee.name || !employee.department) return { error: 'Name and department are required.' };
  if (employee.password.length < 10) return { error: 'Temporary password must contain at least 10 characters.' };
  return { employee };
}

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected',
  });
});

async function login(req, res) {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ username }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = jwt.sign({}, jwtSecret, { subject: user._id.toString(), expiresIn: '8h' });
  res.cookie(sessionCookie, token, { ...cookieOptions(), maxAge: sessionDurationMs });
  return res.json({ user: serializeUser(user) });
}

function logout(_req, res) {
  res.clearCookie(sessionCookie, cookieOptions());
  return res.status(204).end();
}

function currentUser(req, res) {
  return res.json({ user: serializeUser(req.user) });
}

async function updateProfile(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : '';
  if (!name || !department) return res.status(400).json({ error: 'Name and department are required.' });

  req.user.name = name;
  req.user.department = department;
  req.user.contactNumber = contactNumber;
  await req.user.save();
  return res.json({ user: serializeUser(req.user) });
}

async function changePassword(req, res) {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 10) {
    return res.status(400).json({ error: 'New password must contain at least 10 characters.' });
  }
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  return res.json({ message: 'Password updated.' });
}

const authRoutes = createAuthRoutes({
  loginLimiter,
  requireAuth,
  login,
  logout,
  currentUser,
  updateProfile,
  changePassword,
});
app.use('/api', authRoutes);

const employeeRoutes = createEmployeeRoutes({
  requireAuth,
  requireManager,
  listEmployees: async (req, res) => {
    const employees = req.user.role === 'manager'
      ? await User.find({ role: 'employee' }).sort({ name: 1 })
      : [req.user];
    return res.json({ employees: employees.map(serializeUser) });
  },
  createEmployee: async (req, res) => {
    const result = validateEmployee(req.body);
    if (result.error) return res.status(400).json({ error: result.error });

    const { password, ...details } = result.employee;
    const employee = await User.create({
      ...details,
      role: 'employee',
      passwordHash: await bcrypt.hash(password, 12),
    });
    return res.status(201).json({ employee: serializeUser(employee) });
  },
  deleteEmployee: async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Employee not found.' });
    const employee = await User.findOne({ _id: req.params.id, role: 'employee' });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const assignedTasks = await Task.find({ owner: employee._id });
    for (const task of assignedTasks) {
      recordTaskEvent(task, req.user, 'assignment', `Unassigned from ${employee.username} because the employee account was deleted.`);
      task.owner = null;
      await task.save();
    }
    await User.deleteOne({ _id: employee._id, role: 'employee' });
    return res.json({ employeeId: employee._id.toString(), unassignedTaskCount: assignedTasks.length });
  },
});
app.use('/api', employeeRoutes);

async function getAnalytics(req, res) {
  const parsed = await reportFilters(req.query, req.user);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { taskMatch, taskConditions, activityMatch, filters, fromDate, toDate } = parsed;
  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [analytics] = await Task.aggregate([
    { $match: taskMatch },
    {
      $facet: {
        summary: [{
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $in: ['$status', ['Todo', 'Review']] }, 1, 0] } },
            inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
            overdue: {
              $sum: {
                $cond: [{
                  $and: [
                    { $ne: ['$status', 'Done'] },
                    { $ne: ['$dueDate', ''] },
                    { $lt: ['$dueDate', today] },
                  ],
                }, 1, 0],
              },
            },
          },
        }],
        byStatus: [
          { $group: { _id: '$status', count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        byPriority: [
          { $group: { _id: '$priority', count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);
  const completionMatch = {
    ...(taskMatch.owner ? { owner: taskMatch.owner } : {}),
    ...(taskMatch.status ? { status: taskMatch.status } : {}),
    ...(taskMatch.priority ? { priority: taskMatch.priority } : {}),
  };
  const [completionAnalytics] = await Task.aggregate([
    { $match: completionMatch },
    {
      $facet: {
        daily: completionTrendStages('%Y-%m-%d', 14, fromDate, toDate),
        weekly: completionTrendStages('%G-W%V', 12, fromDate, toDate),
        monthly: completionTrendStages('%Y-%m', 12, fromDate, toDate),
      },
    },
  ]);
  const summary = analytics?.summary[0] || {
    total: 0, completed: 0, pending: 0, inProgress: 0, overdue: 0,
  };
  const stats = {
    total: summary.total,
    completed: summary.completed,
    pending: summary.pending,
    inProgress: summary.inProgress,
    overdue: summary.overdue,
  };

  const activityPipeline = [
    { $match: activityMatch },
    {
      $lookup: {
        from: Task.collection.name,
        localField: 'task',
        foreignField: '_id',
        as: 'taskRecord',
      },
    },
    { $unwind: { path: '$taskRecord', preserveNullAndEmptyArrays: true } },
  ];
  if (filters.status) activityPipeline.push({ $match: { 'taskRecord.status': filters.status } });
  if (filters.priority) activityPipeline.push({ $match: { 'taskRecord.priority': filters.priority } });
  activityPipeline.push(
    { $sort: { createdAt: -1 } },
    { $limit: 50 },
    {
      $project: {
        id: { $toString: '$_id' },
        employeeName: 1,
        taskTitle: 1,
        message: 1,
        createdAt: 1,
      },
    },
  );
  const activity = await WorkUpdate.aggregate(activityPipeline);

  const result = {
    role: req.user.role,
    filters,
    stats,
    completionPercentage: stats.total ? Math.round((stats.completed / stats.total) * 100) : 0,
    byStatus: analytics?.byStatus || [],
    byPriority: analytics?.byPriority || [],
    completionTrends: {
      daily: completionAnalytics?.daily || [],
      weekly: completionAnalytics?.weekly || [],
      monthly: completionAnalytics?.monthly || [],
    },
    activity,
  };

  if (req.user.role === 'manager') {
    const employeeFilter = { role: 'employee' };
    if (filters.employee) employeeFilter._id = new mongoose.Types.ObjectId(filters.employee);
    result.employeePerformance = await User.aggregate([
      { $match: employeeFilter },
      {
        $lookup: {
          from: Task.collection.name,
          let: { employeeId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$owner', '$$employeeId'] },
                ...taskConditions,
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                completed: { $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] } },
                pending: { $sum: { $cond: [{ $in: ['$status', ['Todo', 'Review']] }, 1, 0] } },
                overdue: {
                  $sum: {
                    $cond: [{
                      $and: [
                        { $ne: ['$status', 'Done'] },
                        { $ne: ['$dueDate', ''] },
                        { $lt: ['$dueDate', today] },
                      ],
                    }, 1, 0],
                  },
                },
              },
            },
          ],
          as: 'taskStats',
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          username: 1,
          name: 1,
          stats: {
            $ifNull: [
              { $arrayElemAt: ['$taskStats', 0] },
              { total: 0, completed: 0, pending: 0, overdue: 0 },
            ],
          },
        },
      },
      { $sort: { name: 1 } },
    ]);
    result.employeePerformance = result.employeePerformance.map((employee) => {
      const stats = {
        total: employee.stats.total,
        completed: employee.stats.completed,
        pending: employee.stats.pending,
        overdue: employee.stats.overdue,
      };
      return {
        ...employee,
        stats,
        completionPercentage: stats.total ? Math.round((stats.completed / stats.total) * 100) : 0,
      };
    });
  } else {
    const taskHistory = await Task.find(taskMatch)
      .sort({ createdAt: -1 })
      .limit(250)
      .select('title status priority project dueDate createdAt updatedAt completedAt')
      .populate('owner', 'name username')
      .lean();
    result.taskHistory = taskHistory.map(serializeReportTask);
    const deadlineMatch = { $and: [taskMatch, { status: { $ne: 'Done' } }] };
    const [dueToday, approaching, overdue] = await Promise.all([
      Task.find({ $and: [deadlineMatch, { dueDate: today }] })
        .sort({ dueDate: 1, priority: -1 }).limit(50).select('title status priority project dueDate createdAt updatedAt completedAt').populate('owner', 'name username').lean(),
      Task.find({ $and: [deadlineMatch, { dueDate: { $gt: today, $lte: weekAhead } }] })
        .sort({ dueDate: 1, priority: -1 }).limit(50).select('title status priority project dueDate createdAt updatedAt completedAt').populate('owner', 'name username').lean(),
      Task.find({ $and: [deadlineMatch, { dueDate: { $lt: today, $ne: '' } }] })
        .sort({ dueDate: 1, priority: -1 }).limit(50).select('title status priority project dueDate createdAt updatedAt completedAt').populate('owner', 'name username').lean(),
    ]);
    result.deadlines = {
      today: dueToday.map(serializeReportTask),
      approaching: approaching.map(serializeReportTask),
      overdue: overdue.map(serializeReportTask),
    };
  }

  if (req.user.role === 'manager') {
    const taskHistory = await Task.find(taskMatch)
      .sort({ createdAt: -1 })
      .limit(500)
      .select('title status priority project dueDate createdAt updatedAt completedAt')
      .populate('owner', 'name username')
      .lean();
    result.taskHistory = taskHistory.map(serializeReportTask);
  }

  return res.json(result);
}

const reportRoutes = createReportRoutes({ requireAuth, getAnalytics });
app.use('/api', reportRoutes);

async function createWorkUpdate(req, res) {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Only employees can send work updates.' });
  }
  const taskId = typeof req.body?.taskId === 'string' ? req.body.taskId : '';
  if (!mongoose.isValidObjectId(taskId)) return res.status(400).json({ error: 'A valid task ID is required.' });

  const task = await Task.findOne({ _id: taskId, owner: req.user._id });
  if (!task) return res.status(404).json({ error: 'Task not found.' });
  if (task.status === 'Done') return res.status(409).json({ error: 'A completed task cannot be marked as in progress.' });

  const previousStatus = task.status;
  task.status = 'In Progress';
  task.completedAt = null;
  if (previousStatus !== task.status) {
    recordTaskEvent(task, req.user, 'status', `Status changed from ${previousStatus} to In Progress.`);
  }
  await task.save();
  await task.populate('owner', 'name username role');
  const message = `${req.user.name} is currently working on "${task.title}".`;
  const update = await WorkUpdate.create({
    employee: req.user._id,
    employeeName: req.user.name,
    task: task._id,
    taskTitle: task.title,
    message,
  });
  return res.status(201).json({
    task: serializeTask(task),
    update: {
      id: update._id.toString(),
      employeeName: update.employeeName,
      taskTitle: update.taskTitle,
      message: update.message,
      createdAt: update.createdAt.toISOString(),
    },
  });
}

const workUpdateRoutes = createWorkUpdateRoutes({
  requireAuth,
  requireManager,
  listWorkUpdates: async (_req, res) => {
    const updates = await WorkUpdate.find().sort({ createdAt: -1 }).limit(50);
    return res.json({
      updates: updates.map((update) => ({
        id: update._id.toString(),
        employeeName: update.employeeName,
        taskTitle: update.taskTitle,
        message: update.message,
        createdAt: update.createdAt.toISOString(),
      })),
    });
  },
  createWorkUpdate,
});
app.use('/api', workUpdateRoutes);

const taskRoutes = createTaskRoutes({
  requireAuth,
  requireManager,
  listTasks: async (req, res) => {
    const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
    const tasks = await Task.find(filter).sort({ createdAt: -1 }).populate('owner', 'name username role');
    res.json(tasks.map(serializeTask));
  },
  createTask: async (req, res) => {
    const result = validateTask(req.body);
    if (result.error) return res.status(400).json({ error: result.error });
    const assignment = await resolveTaskOwner(req.user, req.body, null);
    if (assignment.error) return res.status(400).json({ error: assignment.error });

    const task = await Task.create({
      ...result.task,
      owner: assignment.owner,
      completedAt: result.task.status === 'Done' ? new Date() : null,
      history: [{
        actor: req.user._id,
        actorName: req.user.name,
        action: 'created',
        details: `Assigned to ${req.body.assigneeUsername.trim().toLowerCase()}.`,
      }],
    });
    await task.populate('owner', 'name username role');
    return res.status(201).json(serializeTask(task));
  },
  updateTask: async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Task not found.' });
    if (req.user.role === 'employee') {
      const editableFields = new Set(['status', 'progress']);
      if (Object.keys(req.body || {}).some((field) => !editableFields.has(field))) {
        return res.status(403).json({ error: 'Employees can only update task status and progress.' });
      }
    }
    const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
    const existing = await Task.findOne({ _id: req.params.id, ...filter });
    if (!existing) return res.status(404).json({ error: 'Task not found.' });

    const result = validateTask(req.body, serializeTask(existing));
    if (result.error) return res.status(400).json({ error: result.error });
    const assignment = await resolveTaskOwner(req.user, req.body, existing);
    if (assignment.error) return res.status(400).json({ error: assignment.error });

    const previousStatus = existing.status;
    const previousProgress = existing.progress ?? 0;
    const previousOwnerId = existing.owner?.toString() || '';
    const statusChanged = existing.status !== result.task.status;
    const progressChanged = previousProgress !== result.task.progress;
    const ownerChanged = previousOwnerId !== assignment.owner.toString();
    const detailsChanged = ['title', 'description', 'priority', 'startDate', 'dueDate', 'project', 'labels']
      .some((field) => JSON.stringify(existing[field] ?? '') !== JSON.stringify(result.task[field] ?? ''));
    let assignmentDetails = '';
    if (ownerChanged) {
      const previousOwner = previousOwnerId
        ? await User.findById(previousOwnerId).select('username').lean()
        : null;
      const nextOwner = await User.findById(assignment.owner).select('username').lean();
      assignmentDetails = previousOwner
        ? `Reassigned from ${previousOwner.username} to ${nextOwner.username}.`
        : `Assigned to ${nextOwner.username}.`;
    }

    Object.assign(existing, result.task, { owner: assignment.owner });
    if (result.task.status === 'Done' && statusChanged) existing.completedAt = new Date();
    else if (result.task.status !== 'Done') existing.completedAt = null;
    if (detailsChanged) recordTaskEvent(existing, req.user, 'details', 'Task details were updated.');
    if (ownerChanged) recordTaskEvent(existing, req.user, 'assignment', assignmentDetails);
    if (statusChanged) {
      recordTaskEvent(existing, req.user, 'status', `Status changed from ${previousStatus} to ${result.task.status}.`);
    }
    if (progressChanged) {
      recordTaskEvent(existing, req.user, 'progress', `Progress updated from ${previousProgress}% to ${result.task.progress}%.`);
    }
    await existing.save();
    if (req.user.role === 'employee' && statusChanged && result.task.status === 'Done') {
      await WorkUpdate.create({
        employee: req.user._id,
        employeeName: req.user.name,
        task: existing._id,
        taskTitle: existing.title,
        message: `${req.user.name} completed "${existing.title}".`,
      });
    }
    await existing.populate('owner', 'name username role');
    return res.json(serializeTask(existing));
  },
  addComment: async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Task not found.' });
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    if (!comment) return res.status(400).json({ error: 'Comment cannot be empty.' });
    if (comment.length > 2000) return res.status(400).json({ error: 'Comment must be 2000 characters or fewer.' });

    const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
    const task = await Task.findOne({ _id: req.params.id, ...filter });
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    recordTaskEvent(task, req.user, 'comment', comment);
    await task.save();
    await task.populate('owner', 'name username role');
    return res.status(201).json(serializeTask(task));
  },
  deleteTask: async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Task not found.' });
    const deleted = await Task.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Task not found.' });

    return res.status(204).end();
  },
});
app.use('/api', taskRoutes);

app.use((error, _req, res, _next) => {
  if (error.code === 11000) return res.status(409).json({ error: 'That username is already in use.' });
  if (error.name === 'ValidationError') return res.status(400).json({ error: 'Submitted information is invalid.' });
  const status = error.status || error.statusCode || 500;
  res.status(status).json({ error: status >= 500 ? 'The server could not complete the request.' : error.message });
});

async function start() {
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters in server/.env.');
  }
  await mongoose.connect(mongoUri);
  if (!(await User.exists({ role: 'manager' }))) {
    const username = process.env.BOOTSTRAP_MANAGER_USERNAME?.trim().toLowerCase();
    const password = process.env.BOOTSTRAP_MANAGER_PASSWORD;
    if (!username || !password || password.length < 12) {
      throw new Error('Configure BOOTSTRAP_MANAGER_USERNAME and a BOOTSTRAP_MANAGER_PASSWORD of at least 12 characters in server/.env.');
    }
    await User.create({
      username,
      name: process.env.BOOTSTRAP_MANAGER_NAME?.trim() || 'Manager',
      department: process.env.BOOTSTRAP_MANAGER_DEPARTMENT?.trim() || 'Management',
      contactNumber: process.env.BOOTSTRAP_MANAGER_CONTACT?.trim() || '',
      role: 'manager',
      passwordHash: await bcrypt.hash(password, 12),
    });
    console.log(`Created initial manager account "${username}".`);
  }
  app.listen(port, () => {
    console.log(`Task Flow API listening on http://localhost:${port}`);
    console.log(`Connected to MongoDB database "${mongoose.connection.name}".`);
  });
}

export { app, recordTaskEvent, reportFilters, requireManager, validateEmployee, validateTask };

if (process.env.NODE_ENV !== 'test') {
  start().catch((error) => {
    console.error('Could not start Task Flow API:', error.message);
    process.exitCode = 1;
  });
}
