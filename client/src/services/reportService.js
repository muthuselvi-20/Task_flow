import api from './api';

export async function getAnalytics(filters) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ''),
  );
  const { data } = await api.get('/api/reports/analytics', { params });
  return data;
}
