import api from './api';

export async function currentUser() {
  const { data } = await api.get('/api/auth/me');
  return data.user;
}

export async function login(username, password) {
  const { data: health } = await api.get('/api/health', {
    validateStatus: (status) => status === 503 || (status >= 200 && status < 300),
  });
  if (health.database !== 'connected') {
    throw new Error('The database connection is unavailable. Try again after the service is restored.');
  }
  const { data } = await api.post('/api/auth/login', { username, password });
  return data.user;
}

export async function logout() {
  await api.post('/api/auth/logout');
}

export async function updateProfile(profile) {
  const { data } = await api.patch('/api/profile', profile);
  return data.user;
}

export async function changePassword(currentPassword, newPassword) {
  const { data } = await api.put('/api/profile/password', { currentPassword, newPassword });
  return data;
}

export async function listEmployees() {
  const { data } = await api.get('/api/reports/employees');
  return data.employees;
}

export async function createEmployee(employee) {
  const { data } = await api.post('/api/reports/employees', employee);
  return data.employee;
}

export async function deleteEmployee(id) {
  const { data } = await api.delete(`/api/reports/employees/${id}`);
  return data;
}

export async function reportWorking(taskId) {
  const { data } = await api.post('/api/work-updates', { taskId });
  return data;
}

export async function listWorkUpdates() {
  const { data } = await api.get('/api/work-updates');
  return data.updates;
}
