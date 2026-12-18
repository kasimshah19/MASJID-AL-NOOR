import api from './axios.js';

export const getRamadanCalendar = async ({ hijriYear, signal } = {}) => {
  const { data } = await api.get('/ramadan', {
    params: hijriYear ? { hijriYear } : undefined,
    signal,
  });
  return data.data;
};
