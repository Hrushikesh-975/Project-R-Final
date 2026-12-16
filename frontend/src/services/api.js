const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

function getAuthHeaders(json = true) {
  const token = localStorage.getItem('anr_admin_token');
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function parseResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function createStayBooking(payload) {
  const response = await fetch(`${API_URL}/api/book-stay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data.error || 'Failed to submit stay booking enquiry.');
  }
  return data;
}

export async function createEventBooking(payload) {
  const response = await fetch(`${API_URL}/api/book-event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data.error || 'Failed to submit event booking enquiry.');
  }
  return data;
}

export async function adminLogin(username, password) {
  const response = await fetch(`${API_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data.error || 'Invalid credentials.');
  }
  if (data.token) {
    localStorage.setItem('anr_admin_token', data.token);
  }
  return data;
}

export function isAdminAuthenticated() {
  return !!localStorage.getItem('anr_admin_token');
}

export async function adminLogout() {
  const token = localStorage.getItem('anr_admin_token');
  try {
    if (token) {
      await fetch(`${API_URL}/api/admin/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
    }
  } catch {
    // ignore network errors on logout
  } finally {
    localStorage.removeItem('anr_admin_token');
  }
}

async function adminFetch(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(options.method !== 'GET'),
      ...(options.headers || {})
    }
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem('anr_admin_token');
    }
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export async function getStayBookings() {
  return adminFetch('/api/stay-bookings', { method: 'GET' });
}

export async function getEventBookings() {
  return adminFetch('/api/event-bookings', { method: 'GET' });
}

export async function updateStayBookingStatus(id, status) {
  return adminFetch(`/api/stay-bookings/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export async function updateStayBookingDetails(id, payload) {
  return adminFetch(`/api/stay-bookings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteStayBooking(id) {
  return adminFetch(`/api/stay-bookings/${id}`, {
    method: 'DELETE'
  });
}

export async function createAdminStayBooking(payload) {
  return adminFetch('/api/admin/stay-bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateEventBookingStatus(id, status) {
  return adminFetch(`/api/event-bookings/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export async function updateEventBookingDetails(id, payload) {
  return adminFetch(`/api/event-bookings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteEventBooking(id) {
  return adminFetch(`/api/event-bookings/${id}`, {
    method: 'DELETE'
  });
}

export async function createAdminEventBooking(payload) {
  return adminFetch('/api/admin/event-bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function checkHealth() {
  const response = await fetch(`${API_URL}/api/health`);
  const data = await parseResponse(response);
  if (!response.ok) throw new Error('Health check failed');
  return data;
}
