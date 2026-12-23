import { useCallback, useEffect, useState } from 'react';
import {
  changeAdminPasswordApi,
  getAdminNotificationStatus,
  resolveMediaUrl,
  sendAdminTestNotification,
  subscribeAdminPush,
  unsubscribeAdminPush,
  updateAdminSiteContent,
  uploadAdminImage
} from '../../services/api';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function AdminSettingsTab({ settings, onReload, onNotify, onRefreshPublic }) {
  const [form, setForm] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [notifyStatus, setNotifyStatus] = useState(null);
  const [notifyStatusLoading, setNotifyStatusLoading] = useState(true);
  const [testingNotify, setTestingNotify] = useState(false);
  const [pushSupported] = useState(
    () => typeof window !== 'undefined'
      && 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  const loadNotifyStatus = useCallback(async () => {
    setNotifyStatusLoading(true);
    try {
      const res = await getAdminNotificationStatus();
      setNotifyStatus(res);
      if (pushSupported) {
        try {
          const reg = await navigator.serviceWorker.getRegistration('/');
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          setPushSubscribed(Boolean(sub));
        } catch {
          setPushSubscribed(false);
        }
      }
    } catch (err) {
      onNotify(err.message || 'Unable to load notification settings.', 'error');
    } finally {
      setNotifyStatusLoading(false);
    }
  }, [onNotify, pushSupported]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNotifyStatus();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadNotifyStatus]);

  const handleTestNotification = async () => {
    setTestingNotify(true);
    try {
      const res = await sendAdminTestNotification();
      const delivered = (res.results || []).filter((r) => r.ok).map((r) => r.channel);
      if (res.success) {
        const failedText = res.failed ? ` Some channels failed: ${res.failed}` : '';
        onNotify(`Test notification sent via ${delivered.join(', ') || 'configured channel'}. Check your email/phone.${failedText}`, res.allOk === false ? 'error' : 'success');
      } else {
        onNotify(res.error || 'Test notification failed.', 'error');
      }
      await loadNotifyStatus();
    } catch (err) {
      onNotify(err.message || 'Test notification failed.', 'error');
    } finally {
      setTestingNotify(false);
    }
  };

  const handleEnablePush = async () => {
    if (!pushSupported) {
      onNotify('Phone notifications are not supported in this browser. Use Chrome on Android, or on iPhone add this site to your Home Screen (iOS 16.4+) and open it from there.', 'error');
      return;
    }
    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        onNotify('Notification permission was blocked. Allow notifications for this site in your browser settings and try again.', 'error');
        return;
      }

      let publicKey = notifyStatus?.channels?.push?.publicKey;
      if (!publicKey) {
        const latest = await getAdminNotificationStatus();
        publicKey = latest?.channels?.push?.publicKey;
      }
      if (!publicKey) throw new Error('Push service is not ready yet. Refresh and try again.');

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey)
        });
      }
      await subscribeAdminPush(subscription.toJSON());
      setPushSubscribed(true);
      await loadNotifyStatus();
      onNotify('Phone notifications enabled on this device. Tap "Send Test Notification" to verify.', 'success');
    } catch (err) {
      onNotify(err.message || 'Unable to enable phone notifications.', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const subscription = reg ? await reg.pushManager.getSubscription() : null;
      if (subscription) {
        await unsubscribeAdminPush(subscription.endpoint).catch(() => {});
        await subscription.unsubscribe();
      }
      setPushSubscribed(false);
      await loadNotifyStatus();
      onNotify('Phone notifications disabled on this device.', 'success');
    } catch (err) {
      onNotify(err.message || 'Unable to disable phone notifications.', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const channels = notifyStatus?.channels || {};
  const anyNotifyConfigured = Boolean(notifyStatus?.anyConfigured);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await uploadAdminImage(file);
      setForm((prev) => ({ ...prev, logoUrl: res.url }));
      onNotify('Logo uploaded. Save Resort Settings to publish.', 'success');
    } catch (err) {
      onNotify(err.message || 'Logo upload failed.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanRaw = String(form.phone || '').replace(/\D/g, '').slice(-10);
      const cleanWa = String(form.whatsappNumber || '').replace(/\D/g, '');
      await updateAdminSiteContent('settings', {
        ...form,
        phoneRaw: cleanRaw || form.phoneRaw,
        whatsappNumber: cleanWa.length === 10 ? `91${cleanWa}` : (cleanWa || form.whatsappNumber)
      });
      onNotify('Resort settings saved and published to website.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onNotify('New password and confirmation do not match.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      onNotify('New password must be at least 8 characters.', 'error');
      return;
    }
    setChangingPass(true);
    try {
      await changeAdminPasswordApi(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('Admin password updated successfully.', 'success');
    } catch (err) {
      onNotify(err.message || 'Failed to update password.', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="admin-section" style={{ display: 'grid', gap: '22px' }}>
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Resort Details, Timings &amp; Policies</h2>
            <p>Currency: INR (₹) · Timezone: Indian Standard Time (IST) · Date Format: DD/MM/YYYY</p>
          </div>
        </div>
        <form onSubmit={handleSaveSettings} className="admin-form-grid">
          <div className="admin-field">
            <label>Resort Name *</label>
            <input type="text" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Short Name</label>
            <input type="text" value={form.shortName || ''} onChange={(e) => setForm({ ...form, shortName: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Resort Logo (Optional — upload JPG/PNG/WEBP under 2 MB)</label>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleLogoUpload} disabled={uploadingLogo} />
              {form.logoUrl && (
                <>
                  <img src={resolveMediaUrl(form.logoUrl)} alt="Logo preview" style={{ width: '42px', height: '42px', borderRadius: '8px', objectFit: 'cover' }} />
                  <button type="button" onClick={() => setForm({ ...form, logoUrl: '' })} className="admin-chip-btn danger">Remove Logo</button>
                </>
              )}
            </div>
          </div>
          <div className="admin-field">
            <label>Contact Phone *</label>
            <input type="text" required value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>WhatsApp Number (with 91) *</label>
            <input type="text" required value={form.whatsappNumber || ''} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} placeholder="919923862323" />
          </div>
          <div className="admin-field">
            <label>Email Address *</label>
            <input type="email" required value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Instagram Handle</label>
            <input type="text" value={form.instagramHandle || ''} onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Check-in Time (IST)</label>
            <input type="text" value={form.checkIn || ''} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} placeholder="11:00 AM" />
          </div>
          <div className="admin-field">
            <label>Check-out Time (IST)</label>
            <input type="text" value={form.checkOut || ''} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} placeholder="11:00 AM" />
          </div>
          <div className="admin-field full">
            <label>Resort Address *</label>
            <input type="text" required value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Booking Policy</label>
            <textarea rows="2" value={form.bookingPolicy || ''} onChange={(e) => setForm({ ...form, bookingPolicy: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Cancellation Policy</label>
            <textarea rows="2" value={form.cancellationPolicy || ''} onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })} />
          </div>
          <div className="admin-modal-actions full">
            <button type="submit" disabled={saving || uploadingLogo} className="admin-btn-primary">
              {saving ? 'Saving...' : 'Save Resort Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Change Admin Password */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Change Admin Password</h2>
            <p>Update your login password. Minimum 8 characters recommended.</p>
          </div>
        </div>
        <form onSubmit={handlePasswordChange} className="admin-form-grid" style={{ maxWidth: '560px' }}>
          <div className="admin-field full">
            <label>Current Password *</label>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>New Password *</label>
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Confirm New Password *</label>
            <input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          <div className="admin-modal-actions full" style={{ justifyContent: 'flex-start' }}>
            <button type="submit" disabled={changingPass} className="admin-btn-primary">
              {changingPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Admin Notifications */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Admin Notifications</h2>
            <p>Get alerted by email or phone whenever a customer submits a new enquiry.</p>
          </div>
        </div>
        <div style={{ display: 'grid', gap: '10px' }}>
          {notifyStatusLoading && !notifyStatus ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Checking notification channels...</p>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.9rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--forest)', minWidth: '150px' }}>Phone push (this phone):</span>
                <span style={{ color: pushSubscribed ? '#1b5e20' : '#b71c1c', fontWeight: 600 }}>
                  {pushSubscribed
                    ? `Enabled on this device${channels.push?.subscriberCount > 1 ? ` (${channels.push.subscriberCount} devices total)` : ''}`
                    : channels.push?.subscriberCount > 0
                      ? `Enabled on ${channels.push.subscriberCount} other device(s) — not this one`
                      : 'Not enabled yet'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.9rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--forest)', minWidth: '150px' }}>Email alerts:</span>
                <span style={{ color: channels.email?.configured ? '#1b5e20' : '#b71c1c', fontWeight: 600 }}>
                  {channels.email?.configured ? `Enabled → ${channels.email.to}` : 'Not configured'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.9rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--forest)', minWidth: '150px' }}>Phone push (ntfy):</span>
                <span style={{ color: channels.ntfy?.configured ? '#1b5e20' : '#b71c1c', fontWeight: 600 }}>
                  {channels.ntfy?.configured ? 'Enabled' : 'Not configured'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.9rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--forest)', minWidth: '150px' }}>Phone push (Telegram):</span>
                <span style={{ color: channels.telegram?.configured ? '#1b5e20' : '#b71c1c', fontWeight: 600 }}>
                  {channels.telegram?.configured ? 'Enabled' : 'Not configured'}
                </span>
              </div>
              {!pushSupported && (
                <p style={{ background: '#f4f7f3', color: '#31533f', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', lineHeight: 1.6 }}>
                  This browser does not support phone push notifications. Open the admin panel in Chrome on Android, or on iPhone add this site to your Home Screen (iOS 16.4+) and enable alerts from there.
                </p>
              )}
              {!pushSubscribed && pushSupported && (
                <p style={{ background: '#eef5ee', color: '#244733', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', lineHeight: 1.6 }}>
                  To get free instant alerts on your phone, tap <strong>Enable Phone Notifications</strong> below and allow notifications when your browser asks. No Azure settings or external accounts are needed.
                </p>
              )}
              {!anyNotifyConfigured && (
                <p style={{ background: '#fff8e1', color: '#6b4f00', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', lineHeight: 1.6 }}>
                  No alerts are active yet. Enable phone notifications below, or add the optional email/ntfy/Telegram settings from <code>backend/.env.example</code> to your server environment variables.
                </p>
              )}
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
                {pushSupported && (
                  <button
                    type="button"
                    onClick={pushSubscribed ? handleDisablePush : handleEnablePush}
                    disabled={pushBusy}
                    className={pushSubscribed ? 'admin-btn-secondary' : 'admin-btn-primary'}
                  >
                    {pushBusy
                      ? 'Please wait...'
                      : pushSubscribed
                        ? 'Disable Phone Notifications on This Device'
                        : 'Enable Phone Notifications on This Phone'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={testingNotify || notifyStatusLoading || !anyNotifyConfigured}
                  className="admin-btn-primary"
                >
                  {testingNotify ? 'Sending test...' : 'Send Test Notification'}
                </button>
                <button
                  type="button"
                  onClick={loadNotifyStatus}
                  disabled={notifyStatusLoading}
                  className="admin-btn-secondary"
                >
                  {notifyStatusLoading ? 'Checking...' : 'Refresh Status'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
