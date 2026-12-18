import api from './axios.js';

export const getHijriCalendarMonth = async ({
  year,
  month,
  includeSunnahFasts = true,
  signal,
} = {}) => {
  const params = {
    includeSunnahFasts: includeSunnahFasts ? 'true' : 'false',
  };
  if (year) params.year = year;
  if (month) params.month = month;
  const { data } = await api.get('/calendar/hijri', { params, signal });
  return data.data;
};

export const getHijriToday = async ({ signal } = {}) => {
  const { data } = await api.get('/calendar/hijri/today', { signal });
  return data.data;
};

export const getConfirmations = async ({ signal } = {}) => {
  const { data } = await api.get('/calendar/confirmations', { signal });
  return data.data;
};

export const putConfirmation = async (hijriYear, hijriMonth, payload) => {
  const { data } = await api.put(
    `/calendar/confirmations/${hijriYear}/${hijriMonth}`,
    payload
  );
  return data.data;
};

export const deleteConfirmation = async (hijriYear, hijriMonth) => {
  const { data } = await api.delete(
    `/calendar/confirmations/${hijriYear}/${hijriMonth}`
  );
  return data.data;
};
