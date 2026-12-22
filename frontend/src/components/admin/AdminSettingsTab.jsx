import { useState } from 'react';
import {
  changeAdminPasswordApi,
  resolveMediaUrl,
  updateAdminSiteContent,
  uploadAdminImage
} from '../../services/api';

export default function AdminSettingsTab({ settings, onReload, onNotify, onRefreshPublic }) {
  const [form, setForm] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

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
    </div>
  );
}
