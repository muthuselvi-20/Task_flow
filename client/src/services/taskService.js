import api, { baseURL } from './api';

const KEY = 'taskflow.tasks';
export const isDemo = !baseURL;
export const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};
const seed = () => [
  ['Draft project proposal', 'In Progress', 'High', 0, 'College'],
  ['Fix login form validation', 'Todo', 'Urgent', -2, 'Website'],
  ['Review pull request', 'Review', 'Medium', 1, 'Website'],
  ['Prepare interview notes', 'Todo', 'Medium', 5, 'Career'],
  ['Update resume', 'Done', 'Low', -1, 'Career'],
].map(([title, status, priority, offset, project], i) => ({
  id: String(i + 1), title, status, priority, project, dueDate: day(offset), description: '', labels: [],
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
}));

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved;
  } catch { /* unreadable storage: fall back to seed data */ }
  return seed();
};
const store = (tasks) => localStorage.setItem(KEY, JSON.stringify(tasks));
// Accept both API IDs and raw MongoDB IDs.
const normal = (t) => ({ ...t, id: t.id ?? t._id });

export async function list() {
  if (!isDemo) {
    const { data } = await api.get('/api/tasks');
    if (!Array.isArray(data)) throw new Error('Expected an array of tasks');
    return data.map(normal);
  }
  const tasks = load();
  store(tasks);
  return tasks;
}
export async function save(task) {
  const now = new Date().toISOString();
  if (!isDemo) {
    const { id, ...payload } = task;
    const { data } = id ? await api.put(`/api/tasks/${id}`, payload) : await api.post('/api/tasks', payload);
    return normal(data);
  }
  const saved = { ...task, id: task.id || crypto.randomUUID(), createdAt: task.createdAt || now, updatedAt: now };
  saved.startDate ||= '';
  saved.progress ??= 0;
  saved.history ||= [];
  const tasks = load();
  store(task.id ? tasks.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...tasks]);
  return saved;
}
export async function remove(id) {
  if (!isDemo) return api.delete(`/api/tasks/${id}`);
  store(load().filter((t) => t.id !== id));
}

export async function addComment(id, comment) {
  if (!isDemo) {
    const { data } = await api.post(`/api/tasks/${id}/comments`, { comment });
    return normal(data);
  }
  const tasks = load();
  const updated = tasks.map((task) => task.id === id ? {
    ...task,
    history: [...(task.history || []), {
      id: crypto.randomUUID(),
      actorName: 'You',
      action: 'comment',
      details: comment,
      createdAt: new Date().toISOString(),
    }],
    updatedAt: new Date().toISOString(),
  } : task);
  const saved = updated.find((task) => task.id === id);
  store(updated);
  return saved;
}
