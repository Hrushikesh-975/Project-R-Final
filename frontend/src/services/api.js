const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('/api/')) return `${API_URL}${url}`;
  return url;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return reject(new Error('Please upload a JPG, PNG, or WEBP image.'));
    }
    if (file.size > 2 * 1024 * 1024) {
      return reject(new Error('Image must be smaller than 2 MB.'));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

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

// ==========================================
// PUBLIC ENDPOINTS
// ==========================================
export async function getPublicSiteData() {
  const response = await fetch(`${API_URL}/api/public/site-data`);
  const data = await parseResponse(response);
  if (!response.ok) throw new Error(data.error || 'Failed to load site data.');
  return data;
}

export async function checkPublicAvailability(checkIn, checkOut) {
  const params = new URLSearchParams({ checkIn, checkOut });
  const response = await fetch(`${API_URL}/api/public/availability?${params.toString()}`);
  const data = await parseResponse(response);
  if (!response.ok) throw new Error(data.error || 'Unable to check availability.');
  return data;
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

export async function createGeneralEnquiry(payload) {
  const response = await fetch(`${API_URL}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data.error || 'Failed to submit enquiry.');
  }
  return data;
}

export async function submitGuestReview(payload) {
  const response = await fetch(`${API_URL}/api/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data.error || 'Failed to submit review.');
  }
  return data;
}

export async function checkHealth() {
  const response = await fetch(`${API_URL}/api/health`);
  const data = await parseResponse(response);
  if (!response.ok) throw new Error('Health check failed');
  return data;
}

// ==========================================
// ADMIN AUTHENTICATION
// ==========================================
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

export async function verifyAdminSession() {
  return adminFetch('/api/admin/me', { method: 'GET' });
}

export async function changeAdminPasswordApi(currentPassword, newPassword) {
  return adminFetch('/api/admin/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword })
  });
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

// ==========================================
// ADMIN DASHBOARD, BOOKINGS, ROOMS, CALENDAR, PAYMENTS, ENQUIRIES, SITE
// ==========================================
export async function getAdminDashboard() {
  return adminFetch('/api/admin/dashboard', { method: 'GET' });
}

export async function getStayBookings() {
  return adminFetch('/api/stay-bookings', { method: 'GET' });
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
  return adminFetch(`/api/stay-bookings/${id}`, { method: 'DELETE' });
}

export async function createAdminStayBooking(payload) {
  return adminFetch('/api/admin/stay-bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getEventBookings() {
  return adminFetch('/api/event-bookings', { method: 'GET' });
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
  return adminFetch(`/api/event-bookings/${id}`, { method: 'DELETE' });
}

// Rooms & Offers
export async function getAdminRooms() {
  return adminFetch('/api/admin/rooms', { method: 'GET' });
}

export async function createAdminRoom(payload) {
  return adminFetch('/api/admin/rooms', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateAdminRoom(id, payload) {
  return adminFetch(`/api/admin/rooms/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminRoom(id) {
  return adminFetch(`/api/admin/rooms/${id}`, { method: 'DELETE' });
}

export async function getAdminOffers() {
  return adminFetch('/api/admin/offers', { method: 'GET' });
}

export async function createAdminOffer(payload) {
  return adminFetch('/api/admin/offers', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateAdminOffer(id, payload) {
  return adminFetch(`/api/admin/offers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminOffer(id) {
  return adminFetch(`/api/admin/offers/${id}`, { method: 'DELETE' });
}

// Availability Calendar
export async function getAdminCalendar(month) {
  const params = new URLSearchParams({ month });
  return adminFetch(`/api/admin/calendar?${params.toString()}`, { method: 'GET' });
}

export async function blockRoomDates(payload) {
  return adminFetch('/api/admin/room-blocks', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function unblockRoomDate(roomId, date) {
  const params = new URLSearchParams({ roomId: String(roomId), date });
  return adminFetch(`/api/admin/room-blocks?${params.toString()}`, { method: 'DELETE' });
}

// Payments
export async function getAdminPayments() {
  return adminFetch('/api/admin/payments', { method: 'GET' });
}

export async function recordAdminPayment(payload) {
  return adminFetch('/api/admin/payments', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminPayment(id) {
  return adminFetch(`/api/admin/payments/${id}`, { method: 'DELETE' });
}

// Enquiries
export async function getAdminEnquiries() {
  return adminFetch('/api/admin/enquiries', { method: 'GET' });
}

export async function updateAdminEnquiry(id, payload) {
  return adminFetch(`/api/admin/enquiries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function convertEnquiryToBooking(id, payload) {
  return adminFetch(`/api/admin/enquiries/${id}/convert`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminEnquiry(id) {
  return adminFetch(`/api/admin/enquiries/${id}`, { method: 'DELETE' });
}

// Website, Gallery & Settings
export async function uploadAdminImage(file) {
  const dataUrl = await fileToDataUrl(file);
  return adminFetch('/api/admin/upload-image', {
    method: 'POST',
    body: JSON.stringify({ dataUrl })
  });
}

export async function getAdminSiteContent() {
  return adminFetch('/api/admin/site-content', { method: 'GET' });
}

export async function updateAdminSiteContent(sectionKey, payload) {
  return adminFetch(`/api/admin/site-content/${sectionKey}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function getAdminGallery() {
  return adminFetch('/api/admin/gallery', { method: 'GET' });
}

export async function addAdminGalleryImage(payload) {
  return adminFetch('/api/admin/gallery', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateAdminGalleryImage(id, payload) {
  return adminFetch(`/api/admin/gallery/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminGalleryImage(id) {
  return adminFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' });
}

// Guest Reviews
export async function getAdminReviews() {
  return adminFetch('/api/admin/reviews', { method: 'GET' });
}

export async function updateAdminReview(id, payload) {
  return adminFetch(`/api/admin/reviews/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteAdminReview(id) {
  return adminFetch(`/api/admin/reviews/${id}`, { method: 'DELETE' });
}

// Admin notifications (email / phone push)
export async function getAdminNotificationStatus() {
  return adminFetch('/api/admin/notifications/status', { method: 'GET' });
}

export async function saveAdminEmailNotificationSettings(payload) {
  return adminFetch('/api/admin/notifications/email', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function sendAdminTestNotification() {
  return adminFetch('/api/admin/notifications/test', { method: 'POST' });
}

export async function subscribeAdminPush(subscription) {
  return adminFetch('/api/admin/push/subscribe', {
    method: 'POST',
    body: JSON.stringify(subscription)
  });
}

export async function unsubscribeAdminPush(endpoint) {
  return adminFetch('/api/admin/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint })
  });
}
