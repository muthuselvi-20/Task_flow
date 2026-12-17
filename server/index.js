import cors from 'cors';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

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

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: [...statuses], default: 'Todo' },
  priority: { type: String, enum: [...priorities], default: 'Medium' },
  dueDate: { type: String, default: '' },
  project: { type: String, default: '' },
  labels: { type: [String], default: [] },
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

function validateTask(input, existing = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Request body must be an object.' };
  }

  const task = {
    title: typeof input.title === 'string' ? input.title.trim() : existing.title,
    description: typeof input.description === 'string' ? input.description : existing.description || '',
    status: input.status ?? existing.status ?? 'Todo',
    priority: input.priority ?? existing.priority ?? 'Medium',
    dueDate: typeof input.dueDate === 'string' ? input.dueDate : existing.dueDate || '',
    project: typeof input.project === 'string' ? input.project.trim() : existing.project || '',
    labels: Array.isArray(input.labels) ? input.labels : existing.labels || [],
  };

  if (!task.title) return { error: 'Task title is required.' };
  if (!statuses.has(task.status)) return { error: 'Task status is invalid.' };
  if (!priorities.has(task.priority)) return { error: 'Task priority is invalid.' };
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
    dueDate: record.dueDate,
    project: record.project,
    labels: record.labels,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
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

app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
}));

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ username }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = jwt.sign({}, jwtSecret, { subject: user._id.toString(), expiresIn: '8h' });
  res.cookie(sessionCookie, token, { ...cookieOptions(), maxAge: sessionDurationMs });
  return res.json({ user: serializeUser(user) });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(sessionCookie, cookieOptions());
  return res.status(204).end();
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: serializeUser(req.user) }));

app.patch('/api/profile', requireAuth, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : '';
  if (!name || !department) return res.status(400).json({ error: 'Name and department are required.' });

  req.user.name = name;
  req.user.department = department;
  req.user.contactNumber = contactNumber;
  await req.user.save();
  return res.json({ user: serializeUser(req.user) });
});

app.put('/api/profile/password', requireAuth, async (req, res) => {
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
});

app.get('/api/reports/employees', requireAuth, async (req, res) => {
  const employees = req.user.role === 'manager'
    ? await User.find({ role: 'employee' }).sort({ name: 1 })
    : [req.user];
  return res.json({ employees: employees.map(serializeUser) });
});

app.post('/api/reports/employees', requireAuth, requireManager, async (req, res) => {
  const result = validateEmployee(req.body);
  if (result.error) return res.status(400).json({ error: result.error });

  const { password, ...details } = result.employee;
  const employee = await User.create({
    ...details,
    role: 'employee',
    passwordHash: await bcrypt.hash(password, 12),
  });
  return res.status(201).json({ employee: serializeUser(employee) });
});

app.get('/api/work-updates', requireAuth, requireManager, async (_req, res) => {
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
});

app.post('/api/work-updates', requireAuth, async (req, res) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Only employees can send work updates.' });
  }
  const taskId = typeof req.body?.taskId === 'string' ? req.body.taskId : '';
  if (!mongoose.isValidObjectId(taskId)) return res.status(400).json({ error: 'A valid task ID is required.' });

  const task = await Task.findOne({ _id: taskId, owner: req.user._id });
  if (!task) return res.status(404).json({ error: 'Task not found.' });
  if (task.status === 'Done') return res.status(409).json({ error: 'A completed task cannot be marked as in progress.' });

  task.status = 'In Progress';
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
});

app.get('/api/tasks', requireAuth, async (req, res) => {
  const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
  const tasks = await Task.find(filter).sort({ createdAt: -1 }).populate('owner', 'name username role');
  res.json(tasks.map(serializeTask));
});

app.post('/api/tasks', requireAuth, requireManager, async (req, res) => {
  const result = validateTask(req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  const assignment = await resolveTaskOwner(req.user, req.body, null);
  if (assignment.error) return res.status(400).json({ error: assignment.error });

  const task = await Task.create({ ...result.task, owner: assignment.owner });
  await task.populate('owner', 'name username role');
  return res.status(201).json(serializeTask(task));
});

app.put('/api/tasks/:id', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Task not found.' });
  const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
  const existing = await Task.findOne({ _id: req.params.id, ...filter });
  if (!existing) return res.status(404).json({ error: 'Task not found.' });

  const result = validateTask(req.body, serializeTask(existing));
  if (result.error) return res.status(400).json({ error: result.error });
  const assignment = await resolveTaskOwner(req.user, req.body, existing);
  if (assignment.error) return res.status(400).json({ error: assignment.error });

  Object.assign(existing, result.task, { owner: assignment.owner });
  await existing.save();
  await existing.populate('owner', 'name username role');
  return res.json(serializeTask(existing));
});

app.delete('/api/tasks/:id', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Task not found.' });
  const filter = req.user.role === 'manager' ? {} : { owner: req.user._id };
  const deleted = await Task.findOneAndDelete({ _id: req.params.id, ...filter });
  if (!deleted) return res.status(404).json({ error: 'Task not found.' });

  return res.status(204).end();
});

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

start().catch((error) => {
  console.error('Could not start Task Flow API:', error.message);
  process.exitCode = 1;
});
