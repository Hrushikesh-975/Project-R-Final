import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getStayBookings,
  getEventBookings,
  updateStayBookingStatus,
  updateStayBookingDetails,
  deleteStayBooking,
  createAdminStayBooking,
  updateEventBookingStatus,
  updateEventBookingDetails,
  deleteEventBooking,
  createAdminEventBooking,
  checkHealth,
  isAdminAuthenticated,
  adminLogout
} from '../services/api';
import { HomeIcon, CalendarIcon, AlertIcon, ClockIcon, PhoneIcon } from '../components/Icons';
import { BookingDetailModal, NewBookingModal } from '../components/AdminModals';
import { buildWhatsAppLink, PAYMENT_LABELS } from '../utils/adminHelpers';

const STATUS_COLORS = {
  new: { bg: '#e3f2fd', color: '#1565c0' },
  contacted: { bg: '#fff8e1', color: '#e65100' },
  confirmed: { bg: '#e8f5e9', color: '#2e7d32' },
  cancelled: { bg: '#ffebee', color: '#c62828' },
  completed: { bg: '#f3e5f5', color: '#6a1b9a' }
};

const PAYMENT_COLORS = {
  unpaid: { bg: '#f5f5f5', color: '#616161' },
  advance_paid: { bg: '#fff3e0', color: '#ef6c00' },
  paid: { bg: '#e8f5e9', color: '#2e7d32' }
};

function StatusBadge({ status }) {
  const s = status || 'new';
  const style = STATUS_COLORS[s] || STATUS_COLORS.new;
  return (
    <span style={{ background: style.bg, color: style.color, padding: '4px 10px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 700, textTransform: 'capitalize', whiteSpace: 'nowrap' }}>
      {s}
    </span>
  );
}

function PaymentBadge({ booking }) {
  const total = Number(booking.quoted_amount) || 0;
  const adv = Number(booking.advance_paid) || 0;
  const pStatus = booking.payment_status || 'unpaid';
  if (total <= 0 && adv <= 0) return <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>-</span>;
  const style = PAYMENT_COLORS[pStatus] || PAYMENT_COLORS.unpaid;
  const balance = Math.max(0, total - adv);
  return (
    <div style={{ fontSize: '0.78rem', lineHeight: 1.4 }}>
      <div><strong>₹{total.toLocaleString('en-IN')}</strong></div>
      <span style={{ display: 'inline-block', marginTop: '2px', background: style.bg, color: style.color, padding: '2px 7px', borderRadius: '50px', fontSize: '0.68rem', fontWeight: 700 }}>
        {PAYMENT_LABELS[pStatus] || 'Unpaid'}
      </span>
      {adv > 0 && balance > 0 && (
        <div style={{ color: '#c62828', fontSize: '0.7rem', fontWeight: 600 }}>Due: ₹{balance.toLocaleString('en-IN')}</div>
      )}
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split('T')[0];

  const [activeTab, setActiveTab] = useState('stay'); // 'stay' | 'event' | 'schedule'
  const [stayBookings, setStayBookings] = useState([]);
  const [eventBookings, setEventBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [serverOnline, setServerOnline] = useState(null);
  const [lastSynced, setLastSynced] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'upcoming' | 'past'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'nearest'

  const [selectedDateCheck, setSelectedDateCheck] = useState(todayStr);
  const [activeModalBooking, setActiveModalBooking] = useState(null); // { booking, type }
  const [newBookingOpen, setNewBookingOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stayData, eventData, health] = await Promise.all([
        getStayBookings(),
        getEventBookings(),
        checkHealth().catch(() => null)
      ]);
      setStayBookings(stayData || []);
      setEventBookings(eventData || []);
      setServerOnline(!!health);
      setLastSynced(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Error in Admin dashboard:', err);
      setServerOnline(false);
      setError(err.message || 'Authentication error or server unavailable.');
      if (err.message.toLowerCase().includes('unauthorized') || err.message.toLowerCase().includes('session')) {
        navigate('/admin/login');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!isAdminAuthenticated()) {
      navigate('/admin/login');
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [navigate, fetchData]);

  const handleLogout = async () => {
    await adminLogout();
    navigate('/admin/login');
  };

  const handleStatusChange = async (type, id, newStatus) => {
    if (newStatus === 'cancelled' && !window.confirm('Mark this booking as cancelled?')) return;
    try {
      if (type === 'stay') {
        await updateStayBookingStatus(id, newStatus);
        setStayBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status: newStatus } : b)));
      } else {
        await updateEventBookingStatus(id, newStatus);
        setEventBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status: newStatus } : b)));
      }
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleSaveDetails = async (type, id, payload) => {
    if (type === 'stay') {
      await updateStayBookingDetails(id, payload);
      setStayBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...payload } : b)));
    } else {
      await updateEventBookingDetails(id, payload);
      setEventBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...payload } : b)));
    }
  };

  const handleDelete = async (type, id) => {
    try {
      if (type === 'stay') {
        await deleteStayBooking(id);
        setStayBookings((prev) => prev.filter((b) => b.id !== id));
      } else {
        await deleteEventBooking(id);
        setEventBookings((prev) => prev.filter((b) => b.id !== id));
      }
    } catch (err) {
      alert('Failed to delete booking: ' + err.message);
    }
  };

  const handleCreateManual = async (type, payload) => {
    if (type === 'stay') {
      await createAdminStayBooking(payload);
      setActiveTab('stay');
    } else {
      await createAdminEventBooking(payload);
      setActiveTab('event');
    }
    await fetchData();
  };

  // KPI metrics
  const totalStay = stayBookings.length;
  const totalEvent = eventBookings.length;
  const totalEnquiries = totalStay + totalEvent;
  const newEnquiries = stayBookings.filter((b) => (b.status || 'new') === 'new').length
    + eventBookings.filter((b) => (b.status || 'new') === 'new').length;
  const confirmedBookings = stayBookings.filter((b) => b.status === 'confirmed').length
    + eventBookings.filter((b) => b.status === 'confirmed').length;
  const todayArrivalsCount = stayBookings.filter((b) => (b.check_in || b.date) === todayStr && b.status !== 'cancelled').length
    + eventBookings.filter((b) => b.event_date === todayStr && b.status !== 'cancelled').length;
  const confirmedRevenue = [...stayBookings, ...eventBookings]
    .filter((b) => b.status === 'confirmed' || b.status === 'completed')
    .reduce((sum, b) => sum + (Number(b.quoted_amount) || 0), 0);
  const collectedRevenue = [...stayBookings, ...eventBookings]
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + (Number(b.advance_paid) || 0), 0);
  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'all' || dateFilter !== 'all' || sortBy !== 'newest';
  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setDateFilter('all');
    setSortBy('newest');
  };

  // Filter + Sort
  const filterAndSort = useCallback((list, isStay) => {
    const filtered = list.filter((item) => {
      if (statusFilter !== 'all' && (item.status || 'new') !== statusFilter) return false;

      const primaryDate = isStay ? (item.check_in || item.date || '') : (item.event_date || '');
      if (dateFilter === 'today' && primaryDate !== todayStr) return false;
      if (dateFilter === 'upcoming' && primaryDate < todayStr) return false;
      if (dateFilter === 'past' && primaryDate >= todayStr) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          item.booking_reference,
          item.name,
          item.phone,
          item.email,
          item.message,
          item.admin_notes,
          isStay ? item.room_name : item.event_type
        ].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (sortBy === 'nearest') {
      return [...filtered].sort((a, b) => {
        const da = (isStay ? (a.check_in || a.date) : a.event_date) || '9999-12-31';
        const db = (isStay ? (b.check_in || b.date) : b.event_date) || '9999-12-31';
        return da.localeCompare(db);
      });
    }
    return filtered;
  }, [statusFilter, dateFilter, searchQuery, sortBy, todayStr]);

  const filteredStay = useMemo(() => filterAndSort(stayBookings, true), [filterAndSort, stayBookings]);
  const filteredEvent = useMemo(() => filterAndSort(eventBookings, false), [filterAndSort, eventBookings]);

  // Schedule & Occupancy Checker data
  const todayCheckIns = stayBookings.filter((b) => (b.check_in || b.date) === todayStr && b.status !== 'cancelled');
  const todayCheckOuts = stayBookings.filter((b) => b.check_out === todayStr && b.status !== 'cancelled');
  const upcomingConfirmedEvents = eventBookings
    .filter((b) => b.event_date >= todayStr && b.status !== 'cancelled')
    .sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''));

  const staysOnSelectedDate = stayBookings.filter((b) => {
    if (b.status === 'cancelled') return false;
    const start = b.check_in || b.date;
    const end = b.check_out || start;
    if (!start) return false;
    return start <= selectedDateCheck && selectedDateCheck < end;
  });
  const eventsOnSelectedDate = eventBookings.filter((b) => b.status !== 'cancelled' && b.event_date === selectedDateCheck);

  const exportCsv = () => {
    const list = activeTab === 'event' ? filteredEvent : filteredStay;
    const label = activeTab === 'event' ? 'event' : 'stay';
    if (!list.length) return alert('No records to export for this filter.');
    const headers = Object.keys(list[0]);
    const csv = '\uFEFF' + [headers.join(',')]
      .concat(list.map((row) => headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ajara-nisarga-${label}-bookings-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-dashboard">
      <div className="container">
        {/* Header Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--gold)', fontWeight: 700, letterSpacing: '2px', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                Management Portal
              </span>
              {serverOnline !== null && (
                <span style={{
                  fontSize: '0.7rem', fontWeight: 700, padding: '2px 10px', borderRadius: '50px',
                  background: serverOnline ? '#e8f5e9' : '#ffebee', color: serverOnline ? '#2e7d32' : '#c62828'
                }}>
                  {serverOnline ? `Connected${lastSynced ? ` · ${lastSynced}` : ''}` : 'Server Offline'}
                </span>
              )}
            </div>
            <h1 style={{ textAlign: 'left', margin: '4px 0 0', fontFamily: "'Playfair Display', serif", fontSize: '2rem' }}>
              Ajara Nisarga Resort Admin
            </h1>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => setNewBookingOpen(true)} className="primary-btn" style={{ borderRadius: '10px', padding: '8px 16px' }}>
              + New Booking
            </button>
            <button onClick={fetchData} style={{ background: '#fff', border: '1px solid #ccc', padding: '8px 14px', borderRadius: '10px', fontWeight: 600 }}>
              Refresh
            </button>
            <button onClick={exportCsv} style={{ background: '#fff', border: '1px solid #ccc', padding: '8px 14px', borderRadius: '10px', fontWeight: 600 }}>
              Export CSV
            </button>
            <button onClick={handleLogout} style={{ background: '#c62828', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '10px', fontWeight: 600 }}>
              Sign Out
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '22px' }}>
          <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', borderLeft: '5px solid var(--forest)' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700 }}>TOTAL ENQUIRIES</span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.6rem', color: 'var(--forest)' }}>{totalEnquiries}</h2>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{totalStay} Stay · {totalEvent} Event</span>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'new' ? 'all' : 'new')}
            style={{ textAlign: 'left', background: '#fff', padding: '16px', borderRadius: '14px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', borderLeft: '5px solid #1565c0' }}
          >
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700 }}>NEW (TAP TO FILTER)</span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.6rem', color: '#1565c0' }}>{newEnquiries}</h2>
            <span style={{ fontSize: '0.72rem', color: '#1565c0', fontWeight: 600 }}>
              {statusFilter === 'new' ? 'Showing New Only' : 'Needs Follow-up'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            style={{ textAlign: 'left', background: '#fff', padding: '16px', borderRadius: '14px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', borderLeft: '5px solid var(--gold)' }}
          >
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700 }}>TODAY&apos;S ARRIVALS / EVENTS</span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.6rem', color: 'var(--gold)' }}>{todayArrivalsCount}</h2>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Tap for schedule</span>
          </button>

          <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', borderLeft: '5px solid #2e7d32' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700 }}>CONFIRMED &amp; COLLECTED</span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.6rem', color: '#2e7d32' }}>{confirmedBookings}</h2>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
              Quoted: ₹{confirmedRevenue.toLocaleString('en-IN')} · Paid: ₹{collectedRevenue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Tabs & Filters */}
        <div style={{ background: '#fff', padding: '16px', borderRadius: '15px', marginBottom: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => setActiveTab('stay')} className="admin-tab-btn" style={{ background: activeTab === 'stay' ? 'var(--forest)' : '#eee', color: activeTab === 'stay' ? '#fff' : '#333' }}>
              <HomeIcon size={16} /> Stay ({stayBookings.length})
            </button>
            <button onClick={() => setActiveTab('event')} className="admin-tab-btn" style={{ background: activeTab === 'event' ? 'var(--forest)' : '#eee', color: activeTab === 'event' ? '#fff' : '#333' }}>
              <CalendarIcon size={16} /> Events ({eventBookings.length})
            </button>
            <button onClick={() => setActiveTab('schedule')} className="admin-tab-btn" style={{ background: activeTab === 'schedule' ? 'var(--forest)' : '#eee', color: activeTab === 'schedule' ? '#fff' : '#333' }}>
              <ClockIcon size={16} /> Today &amp; Availability
            </button>
          </div>

          {activeTab !== 'schedule' && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', flex: '1 1 300px', justifyContent: 'flex-end' }}>
              <input
                type="text"
                placeholder="Search name, phone, ref, notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #ccc', fontSize: '0.85rem', minWidth: '180px', flex: '1 1 180px', maxWidth: '250px' }}
              />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #ccc', fontSize: '0.85rem' }}>
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
              <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #ccc', fontSize: '0.85rem' }}>
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #ccc', fontSize: '0.85rem' }}>
                <option value="newest">Newest First</option>
                <option value="nearest">Nearest Date</option>
              </select>
              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} style={{ padding: '8px 10px', borderRadius: '8px', background: '#ffebee', color: '#c62828', fontSize: '0.8rem', fontWeight: 700 }}>
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {error && (
          <div style={{ background: '#ffebee', color: '#c62828', padding: '14px', borderRadius: '10px', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertIcon size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* ===== STAY BOOKINGS TAB ===== */}
        {activeTab === 'stay' && (
          <div className="card">
            <h2 style={{ marginBottom: '10px' }}>Stay Bookings ({filteredStay.length})</h2>

            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Guest &amp; Notes</th>
                    <th>Contact</th>
                    <th>Check-in / Out</th>
                    <th>Guests</th>
                    <th>Cottage</th>
                    <th>Billing</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="9">Loading stay enquiries...</td></tr>
                  ) : filteredStay.length === 0 ? (
                    <tr><td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: 'var(--muted)' }}>No stay bookings match your filter.</td></tr>
                  ) : (
                    filteredStay.map((b) => (
                      <tr key={b.id}>
                        <td><strong style={{ color: 'var(--gold)' }}>{b.booking_reference || `ANR-S00${b.id}`}</strong></td>
                        <td>
                          <strong>{b.name}</strong>
                          {b.message && <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' }}>&ldquo;{b.message}&rdquo;</div>}
                          {b.admin_notes && <div style={{ fontSize: '0.74rem', color: 'var(--forest)', marginTop: '3px', fontWeight: 600 }}>Note: {b.admin_notes}</div>}
                        </td>
                        <td>
                          {b.phone ? <a href={`tel:+${b.phone.replace(/\D/g, '')}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{b.phone}</a> : '-'}
                          {b.email && <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{b.email}</div>}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div>In: {b.check_in || b.date}</div>
                          <div>Out: {b.check_out || '-'}</div>
                        </td>
                        <td>{b.guests}</td>
                        <td>{b.room_name || 'Garden View Cottage'}</td>
                        <td><PaymentBadge booking={b} /></td>
                        <td><StatusBadge status={b.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select value={b.status || 'new'} onChange={(e) => handleStatusChange('stay', b.id, e.target.value)} style={{ padding: '5px 8px', borderRadius: '6px', fontSize: '0.75rem', border: '1px solid #ccc' }}>
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="cancelled">Cancelled</option>
                              <option value="completed">Completed</option>
                            </select>
                            <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'stay' })} style={{ background: 'var(--cream)', border: '1px solid var(--border)', color: 'var(--forest)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                              Manage
                            </button>
                            {b.phone && (
                              <a href={buildWhatsAppLink(b, 'stay', b.status === 'confirmed' ? 'confirm' : 'followup')} target="_blank" rel="noopener noreferrer" style={{ background: '#25D366', color: '#fff', padding: '5px 9px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="admin-mobile-list">
              {loading ? (
                <p>Loading stay enquiries...</p>
              ) : filteredStay.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 0' }}>No stay bookings match your filter.</p>
              ) : (
                filteredStay.map((b) => (
                  <div key={b.id} className="admin-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ color: 'var(--gold)', fontSize: '0.85rem' }}>{b.booking_reference || `ANR-S00${b.id}`}</strong>
                      <StatusBadge status={b.status} />
                    </div>
                    <h3 style={{ margin: '4px 0 2px', color: 'var(--forest)', fontSize: '1.05rem' }}>{b.name}</h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                      <div>{b.room_name || 'General Stay'} · {b.guests} guests {Number(b.quoted_amount) > 0 ? `· ₹${Number(b.quoted_amount).toLocaleString('en-IN')}` : ''}</div>
                      <div>In: <strong>{b.check_in || b.date}</strong> &rarr; Out: <strong>{b.check_out || '-'}</strong></div>
                      {b.admin_notes && <div style={{ color: 'var(--forest)', fontWeight: 600, marginTop: '4px' }}>Note: {b.admin_notes}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px', alignItems: 'center' }}>
                      <select value={b.status || 'new'} onChange={(e) => handleStatusChange('stay', b.id, e.target.value)} style={{ padding: '7px 8px', borderRadius: '8px', fontSize: '0.8rem', border: '1px solid #ccc', flex: '1 1 110px' }}>
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'stay' })} className="admin-action-chip" style={{ background: 'var(--cream)', border: '1px solid var(--border)', color: 'var(--forest)' }}>
                        Manage
                      </button>
                      {b.phone && (
                        <>
                          <a href={`tel:+${b.phone.replace(/\D/g, '')}`} className="admin-action-chip" style={{ background: 'var(--forest)', color: '#fff' }}>
                            <PhoneIcon size={13} /> Call
                          </a>
                          <a href={buildWhatsAppLink(b, 'stay', b.status === 'confirmed' ? 'confirm' : 'followup')} target="_blank" rel="noopener noreferrer" className="admin-action-chip" style={{ background: '#25D366', color: '#fff' }}>
                            WhatsApp
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ===== EVENT BOOKINGS TAB ===== */}
        {activeTab === 'event' && (
          <div className="card">
            <h2 style={{ marginBottom: '10px' }}>Event &amp; Package Bookings ({filteredEvent.length})</h2>

            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Customer &amp; Notes</th>
                    <th>Contact</th>
                    <th>Occasion &amp; Preferences</th>
                    <th>Event Date</th>
                    <th>Guests</th>
                    <th>Billing</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="9">Loading event enquiries...</td></tr>
                  ) : filteredEvent.length === 0 ? (
                    <tr><td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: 'var(--muted)' }}>No event bookings match your filter.</td></tr>
                  ) : (
                    filteredEvent.map((b) => (
                      <tr key={b.id}>
                        <td><strong style={{ color: 'var(--gold)' }}>{b.booking_reference || `ANR-E00${b.id}`}</strong></td>
                        <td>
                          <strong>{b.name}</strong>
                          {b.message && <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' }}>&ldquo;{b.message}&rdquo;</div>}
                          {b.admin_notes && <div style={{ fontSize: '0.74rem', color: 'var(--forest)', marginTop: '3px', fontWeight: 600 }}>Note: {b.admin_notes}</div>}
                        </td>
                        <td>
                          {b.phone ? <a href={`tel:+${b.phone.replace(/\D/g, '')}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{b.phone}</a> : '-'}
                          {b.email && <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{b.email}</div>}
                        </td>
                        <td>
                          <strong style={{ color: 'var(--forest)' }}>{b.event_type}</strong>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px' }}>
                            <span className="admin-pref-chip">Stay: {b.accommodation_req || 'no'}</span>
                            <span className="admin-pref-chip">Food: {b.food_req || 'yes'}</span>
                            <span className="admin-pref-chip">Decor: {b.decoration_req || 'no'}</span>
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{b.event_date}</td>
                        <td>{b.expected_guests || '-'}</td>
                        <td><PaymentBadge booking={b} /></td>
                        <td><StatusBadge status={b.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select value={b.status || 'new'} onChange={(e) => handleStatusChange('event', b.id, e.target.value)} style={{ padding: '5px 8px', borderRadius: '6px', fontSize: '0.75rem', border: '1px solid #ccc' }}>
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="cancelled">Cancelled</option>
                              <option value="completed">Completed</option>
                            </select>
                            <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'event' })} style={{ background: 'var(--cream)', border: '1px solid var(--border)', color: 'var(--forest)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                              Manage
                            </button>
                            {b.phone && (
                              <a href={buildWhatsAppLink(b, 'event', b.status === 'confirmed' ? 'confirm' : 'followup')} target="_blank" rel="noopener noreferrer" style={{ background: '#25D366', color: '#fff', padding: '5px 9px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="admin-mobile-list">
              {loading ? (
                <p>Loading event enquiries...</p>
              ) : filteredEvent.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 0' }}>No event bookings match your filter.</p>
              ) : (
                filteredEvent.map((b) => (
                  <div key={b.id} className="admin-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ color: 'var(--gold)', fontSize: '0.85rem' }}>{b.booking_reference || `ANR-E00${b.id}`}</strong>
                      <StatusBadge status={b.status} />
                    </div>
                    <h3 style={{ margin: '4px 0 2px', color: 'var(--forest)', fontSize: '1.05rem' }}>{b.name} — {b.event_type}</h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                      <div>Date: <strong>{b.event_date}</strong> · Guests: {b.expected_guests || '-'} {Number(b.quoted_amount) > 0 ? `· ₹${Number(b.quoted_amount).toLocaleString('en-IN')}` : ''}</div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                        <span className="admin-pref-chip">Stay: {b.accommodation_req || 'no'}</span>
                        <span className="admin-pref-chip">Food: {b.food_req || 'yes'}</span>
                        <span className="admin-pref-chip">Decor: {b.decoration_req || 'no'}</span>
                      </div>
                      {b.admin_notes && <div style={{ color: 'var(--forest)', fontWeight: 600, marginTop: '4px' }}>Note: {b.admin_notes}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px', alignItems: 'center' }}>
                      <select value={b.status || 'new'} onChange={(e) => handleStatusChange('event', b.id, e.target.value)} style={{ padding: '7px 8px', borderRadius: '8px', fontSize: '0.8rem', border: '1px solid #ccc', flex: '1 1 110px' }}>
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'event' })} className="admin-action-chip" style={{ background: 'var(--cream)', border: '1px solid var(--border)', color: 'var(--forest)' }}>
                        Manage
                      </button>
                      {b.phone && (
                        <>
                          <a href={`tel:+${b.phone.replace(/\D/g, '')}`} className="admin-action-chip" style={{ background: 'var(--forest)', color: '#fff' }}>
                            <PhoneIcon size={13} /> Call
                          </a>
                          <a href={buildWhatsAppLink(b, 'event', b.status === 'confirmed' ? 'confirm' : 'followup')} target="_blank" rel="noopener noreferrer" className="admin-action-chip" style={{ background: '#25D366', color: '#fff' }}>
                            WhatsApp
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ===== TODAY & AVAILABILITY TAB ===== */}
        {activeTab === 'schedule' && (
          <div style={{ display: 'grid', gap: '18px' }}>
            {/* Date Occupancy / Availability Checker */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <h2 style={{ margin: 0, color: 'var(--forest)' }}>Date Availability Checker</h2>
                  <p style={{ margin: '2px 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
                    Pick any date to see which cottages and event slots are already booked or pending.
                  </p>
                </div>
                <input
                  type="date"
                  value={selectedDateCheck}
                  onChange={(e) => setSelectedDateCheck(e.target.value)}
                  style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--forest)', fontSize: '0.95rem', fontWeight: 600 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
                <div style={{ background: 'var(--cream)', padding: '14px', borderRadius: '14px', border: '1px solid var(--border)' }}>
                  <strong style={{ color: 'var(--forest)', display: 'block', marginBottom: '8px' }}>
                    Cottages Occupied on {selectedDateCheck} ({staysOnSelectedDate.length})
                  </strong>
                  {staysOnSelectedDate.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: '#2e7d32', margin: 0 }}>All cottages appear open on this date.</p>
                  ) : (
                    staysOnSelectedDate.map((b) => (
                      <div key={b.id} style={{ background: '#fff', padding: '10px', borderRadius: '10px', marginBottom: '8px', fontSize: '0.83rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          <strong>{b.room_name}</strong> — {b.name}
                          <div style={{ color: 'var(--muted)' }}>{b.check_in || b.date} &rarr; {b.check_out} ({b.guests} guests)</div>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))
                  )}
                </div>

                <div style={{ background: 'var(--cream)', padding: '14px', borderRadius: '14px', border: '1px solid var(--border)' }}>
                  <strong style={{ color: 'var(--forest)', display: 'block', marginBottom: '8px' }}>
                    Events on {selectedDateCheck} ({eventsOnSelectedDate.length})
                  </strong>
                  {eventsOnSelectedDate.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: '#2e7d32', margin: 0 }}>No events scheduled on this date.</p>
                  ) : (
                    eventsOnSelectedDate.map((b) => (
                      <div key={b.id} style={{ background: '#fff', padding: '10px', borderRadius: '10px', marginBottom: '8px', fontSize: '0.83rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          <strong>{b.event_type}</strong> — {b.name}
                          <div style={{ color: 'var(--muted)' }}>Guests: {b.expected_guests || '-'}</div>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Today's Check-ins / Check-outs & Upcoming Events */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              <div className="card" style={{ marginBottom: 0 }}>
                <h3 style={{ color: 'var(--forest)', marginBottom: '10px' }}>Today&apos;s Check-ins ({todayCheckIns.length})</h3>
                {todayCheckIns.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>No stay check-ins scheduled for today ({todayStr}).</p>
                ) : (
                  todayCheckIns.map((b) => (
                    <div key={b.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                      <div>
                        <strong>{b.name}</strong> ({b.room_name})
                        <div style={{ color: 'var(--muted)' }}>{b.phone} · {b.guests} guests</div>
                      </div>
                      <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'stay' })} className="admin-action-chip" style={{ background: 'var(--cream)', color: 'var(--forest)', border: '1px solid var(--border)' }}>
                        Open
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="card" style={{ marginBottom: 0 }}>
                <h3 style={{ color: 'var(--forest)', marginBottom: '10px' }}>Today&apos;s Check-outs ({todayCheckOuts.length})</h3>
                {todayCheckOuts.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>No stay check-outs scheduled for today.</p>
                ) : (
                  todayCheckOuts.map((b) => (
                    <div key={b.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                      <div>
                        <strong>{b.name}</strong> ({b.room_name})
                        <div style={{ color: 'var(--muted)' }}>{b.phone}</div>
                      </div>
                      <button type="button" onClick={() => setActiveModalBooking({ booking: b, type: 'stay' })} className="admin-action-chip" style={{ background: 'var(--cream)', color: 'var(--forest)', border: '1px solid var(--border)' }}>
                        Open
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="card" style={{ marginBottom: 0 }}>
                <h3 style={{ color: 'var(--forest)', marginBottom: '10px' }}>Upcoming Events ({upcomingConfirmedEvents.length})</h3>
                {upcomingConfirmedEvents.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>No upcoming events scheduled.</p>
                ) : (
                  upcomingConfirmedEvents.slice(0, 6).map((b) => (
                    <div key={b.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                      <div>
                        <strong>{b.event_date}</strong> — {b.event_type}
                        <div style={{ color: 'var(--muted)' }}>{b.name} ({b.expected_guests || '-'})</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {activeModalBooking && (
        <BookingDetailModal
          booking={activeModalBooking.booking}
          type={activeModalBooking.type}
          onClose={() => setActiveModalBooking(null)}
          onSave={handleSaveDetails}
          onDelete={handleDelete}
        />
      )}

      {newBookingOpen && (
        <NewBookingModal
          onClose={() => setNewBookingOpen(false)}
          onCreate={handleCreateManual}
        />
      )}
    </div>
  );
}
