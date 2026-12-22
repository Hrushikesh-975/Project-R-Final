import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  adminLogout,
  getAdminDashboard,
  getAdminEnquiries,
  getAdminGallery,
  getAdminOffers,
  getAdminReviews,
  getAdminRooms,
  getAdminSiteContent,
  getEventBookings,
  getStayBookings,
  isAdminAuthenticated,
  verifyAdminSession
} from '../services/api';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  BOOKING_STATUS_META,
  ENQUIRY_STATUS_META,
  formatDDMMYYYY,
  formatINR
} from '../utils/adminHelpers';
import {
  AlertIcon,
  BedIcon,
  CalendarIcon,
  ClockIcon,
  CloseIcon,
  CreditCardIcon,
  DashboardIcon,
  HomeIcon,
  ImageIcon,
  LeafIcon,
  LogOutIcon,
  MenuIcon,
  MessageIcon,
  SettingsIcon,
  StarIcon
} from '../components/Icons';
import AdminBookingsTab from '../components/admin/AdminBookingsTab';
import AdminRoomsTab from '../components/admin/AdminRoomsTab';
import AdminCalendarTab from '../components/admin/AdminCalendarTab';
import AdminPaymentsTab from '../components/admin/AdminPaymentsTab';
import AdminEnquiriesTab from '../components/admin/AdminEnquiriesTab';
import AdminReviewsTab from '../components/admin/AdminReviewsTab';
import AdminWebsiteTab from '../components/admin/AdminWebsiteTab';
import AdminSettingsTab from '../components/admin/AdminSettingsTab';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { id: 'bookings', label: 'Bookings', Icon: HomeIcon },
  { id: 'rooms', label: 'Rooms & Pricing', Icon: BedIcon },
  { id: 'calendar', label: 'Availability Calendar', Icon: CalendarIcon },
  { id: 'payments', label: 'Payments', Icon: CreditCardIcon },
  { id: 'enquiries', label: 'Enquiries', Icon: MessageIcon },
  { id: 'reviews', label: 'Reviews', Icon: StarIcon },
  { id: 'website', label: 'Website & Gallery', Icon: ImageIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon }
];

export default function Admin() {
  const navigate = useNavigate();
  const { refreshSiteData } = useSiteConfig();

  const [activeNav, setActiveNav] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null); // { message, type: 'success' | 'error' }
  const [openNewBookingOnSwitch, setOpenNewBookingOnSwitch] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [eventBookings, setEventBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [offers, setOffers] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [siteContent, setSiteContent] = useState({ settings: {}, home: {}, about: {} });

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      await verifyAdminSession();
      const [dash, stayList, eventList, roomList, offerList, enqList, galList, revList, content] = await Promise.all([
        getAdminDashboard(),
        getStayBookings(),
        getEventBookings(),
        getAdminRooms(),
        getAdminOffers(),
        getAdminEnquiries(),
        getAdminGallery(),
        getAdminReviews(),
        getAdminSiteContent()
      ]);
      setDashboard(dash);
      setBookings(stayList);
      setEventBookings(eventList);
      setRooms(roomList);
      setOffers(offerList);
      setEnquiries(enqList);
      setGallery(galList);
      setReviews(revList);
      setSiteContent(content);
    } catch (err) {
      const msg = err.message || 'Session expired or server unavailable.';
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('session')) {
        navigate('/admin/login');
        return;
      }
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [navigate, notify]);

  useEffect(() => {
    if (!isAdminAuthenticated()) {
      navigate('/admin/login');
      return undefined;
    }
    const timer = setTimeout(() => {
      loadAllAdminData();
    }, 0);
    return () => clearTimeout(timer);
  }, [navigate, loadAllAdminData]);

  const handleLogout = async () => {
    await adminLogout();
    navigate('/admin/login');
  };

  const handleQuickCreateBooking = () => {
    setOpenNewBookingOnSwitch(true);
    setActiveNav('bookings');
    setSidebarOpen(false);
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];
  const resortSettings = siteContent.settings || {};

  return (
    <div className="admin-shell">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="admin-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Admin navigation">
        <div className="admin-sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="admin-brand-badge"><LeafIcon size={18} /></span>
            <div>
              <strong>{resortSettings.shortName || 'Ajara Nisarga'}</strong>
              <span>Owner Panel</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="admin-sidebar-nav">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeNav === id;
            const pendingReviewsCount = id === 'reviews' ? reviews.filter((r) => !r.is_approved).length : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => { setActiveNav(id); setSidebarOpen(false); }}
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span style={{ flex: 1 }}>{label}</span>
                {pendingReviewsCount > 0 && (
                  <span style={{ background: 'var(--gold)', color: 'var(--forest-dark)', fontSize: '0.7rem', fontWeight: 700, padding: '1px 7px', borderRadius: '50px' }}>
                    {pendingReviewsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <button type="button" onClick={handleLogout} className="admin-nav-item logout">
            <LogOutIcon size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="admin-menu-trigger"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <MenuIcon size={20} />
            </button>
            <div>
              <h1 className="admin-page-title">{currentNavMeta.label}</h1>
              <span className="admin-page-sub">
                {resortSettings.name || 'Ajara Nisarga Resort'} · Today: {formatDDMMYYYY(dashboard?.today || new Date().toISOString())}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadAllAdminData} className="admin-btn-secondary" disabled={loading}>
              {loading ? 'Loading...' : 'Refresh'}
            </button>
            <Link to="/" target="_blank" className="admin-btn-secondary">
              View Website
            </Link>
          </div>
        </header>

        {toast && (
          <div
            role="status"
            className={`admin-toast ${toast.type === 'error' ? 'error' : 'success'}`}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {toast.type === 'error' && <AlertIcon size={16} />}
              <span>{toast.message}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">&times;</button>
          </div>
        )}

        <div className="admin-content">
          {loading && !dashboard ? (
            <div className="admin-card" style={{ textAlign: 'center', padding: '48px' }}>
              <p style={{ color: 'var(--muted)' }}>Loading resort dashboard...</p>
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && dashboard && (
                <DashboardView
                  dashboard={dashboard}
                  onQuickCreateBooking={handleQuickCreateBooking}
                  onGoTo={(tab) => setActiveNav(tab)}
                  onOpenPendingReviews={() => setActiveNav('reviews')}
                />
              )}

              {activeNav === 'bookings' && (
                <AdminBookingsTab
                  bookings={bookings}
                  eventBookings={eventBookings}
                  rooms={rooms}
                  settings={resortSettings}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                  initialShowNew={openNewBookingOnSwitch}
                  onNewHandled={() => setOpenNewBookingOnSwitch(false)}
                />
              )}

              {activeNav === 'rooms' && (
                <AdminRoomsTab
                  rooms={rooms}
                  offers={offers}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                  onRefreshPublic={refreshSiteData}
                />
              )}

              {activeNav === 'calendar' && (
                <AdminCalendarTab
                  onNotify={notify}
                  onReloadBookings={loadAllAdminData}
                />
              )}

              {activeNav === 'payments' && (
                <AdminPaymentsTab
                  settings={resortSettings}
                  onNotify={notify}
                  onReloadBookings={loadAllAdminData}
                />
              )}

              {activeNav === 'enquiries' && (
                <AdminEnquiriesTab
                  enquiries={enquiries}
                  rooms={rooms}
                  settings={resortSettings}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                />
              )}

              {activeNav === 'reviews' && (
                <AdminReviewsTab
                  reviews={reviews}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                  onRefreshPublic={refreshSiteData}
                />
              )}

              {activeNav === 'website' && (
                <AdminWebsiteTab
                  siteContent={siteContent}
                  gallery={gallery}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                  onRefreshPublic={refreshSiteData}
                />
              )}

              {activeNav === 'settings' && (
                <AdminSettingsTab
                  settings={resortSettings}
                  onReload={loadAllAdminData}
                  onNotify={notify}
                  onRefreshPublic={refreshSiteData}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardView({ dashboard, onQuickCreateBooking, onGoTo, onOpenPendingReviews }) {
  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {dashboard.pendingReviews > 0 && (
        <div className="admin-card" style={{ background: '#fffdf5', borderColor: '#ffe082', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <strong style={{ color: '#a15c00' }}>
              {dashboard.pendingReviews} Guest {dashboard.pendingReviews === 1 ? 'Review' : 'Reviews'} Waiting for Approval
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Review and choose whether to display it on the public Reviews page.
            </div>
          </div>
          <button type="button" onClick={onOpenPendingReviews} className="admin-btn-primary">
            Review &amp; Publish
          </button>
        </div>
      )}

      {/* Quick Actions */}
      <div className="admin-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <strong style={{ color: 'var(--forest)', fontSize: '1rem' }}>Quick Actions</strong>
          <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
            Create a phone/walk-in booking or check cottage availability for upcoming dates.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" onClick={onQuickCreateBooking} className="admin-btn-primary">
            + Create Booking
          </button>
          <button type="button" onClick={() => onGoTo('calendar')} className="admin-btn-secondary">
            <CalendarIcon size={15} /> Check Room Availability
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span>Total Bookings</span>
          <strong>{dashboard.totalBookings}</strong>
        </div>
        <div className="admin-kpi-card warn">
          <span>Pending Bookings</span>
          <strong>{dashboard.pendingBookings}</strong>
        </div>
        <div className="admin-kpi-card green">
          <span>Confirmed Bookings</span>
          <strong>{dashboard.confirmedBookings}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Today&apos;s Check-ins / Outs</span>
          <strong>{dashboard.todayCheckIns} In / {dashboard.todayCheckOuts} Out</strong>
        </div>
        <div className="admin-kpi-card green">
          <span>Available Rooms (Today)</span>
          <strong>{dashboard.availableRooms}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Occupied Rooms (Today)</span>
          <strong>{dashboard.occupiedRooms}</strong>
        </div>
        <div className="admin-kpi-card gold">
          <span>Monthly Revenue (INR)</span>
          <strong>{formatINR(dashboard.monthlyRevenue)}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>New Enquiries</span>
          <strong>{dashboard.newEnquiries}</strong>
        </div>
      </div>

      {/* Recent Bookings & Recent Enquiries */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '18px' }}>
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>Recent Bookings</h2>
              <p>Latest stay requests and confirmed reservations.</p>
            </div>
            <button type="button" onClick={() => onGoTo('bookings')} className="admin-chip-btn">View All</button>
          </div>
          {dashboard.recentBookings.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No bookings recorded yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {dashboard.recentBookings.map((b) => {
                const meta = BOOKING_STATUS_META[b.status] || BOOKING_STATUS_META.pending;
                return (
                  <div key={b.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div>
                      <strong>{b.name}</strong> <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>({b.booking_reference})</span>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {b.room_name} · {formatDDMMYYYY(b.check_in || b.date)} &rarr; {formatDDMMYYYY(b.check_out)}
                      </div>
                    </div>
                    <span style={{ background: meta.bg, color: meta.color, padding: '3px 9px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>Recent Enquiries</h2>
              <p>Messages received via the website Contact page.</p>
            </div>
            <button type="button" onClick={() => onGoTo('enquiries')} className="admin-chip-btn">View All</button>
          </div>
          {dashboard.recentEnquiries.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No general enquiries received yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {dashboard.recentEnquiries.map((eq) => {
                const meta = ENQUIRY_STATUS_META[eq.status] || ENQUIRY_STATUS_META.new;
                return (
                  <div key={eq.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div>
                      <strong>{eq.name}</strong> <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>· {eq.phone}</span>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {eq.subject} · <ClockIcon size={12} /> {formatDDMMYYYY(eq.created_at)}
                      </div>
                    </div>
                    <span style={{ background: meta.bg, color: meta.color, padding: '3px 9px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
