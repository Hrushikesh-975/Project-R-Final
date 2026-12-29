import { useState } from 'react';
import {
  createAdminRoom,
  updateAdminRoom,
  deleteAdminRoom,
  createAdminOffer,
  updateAdminOffer,
  deleteAdminOffer,
  uploadAdminImage,
  resolveMediaUrl
} from '../../services/api';
import { formatINR } from '../../utils/adminHelpers';
import { CloseIcon } from '../Icons';

export default function AdminRoomsTab({ rooms, offers, onReload, onNotify, onRefreshPublic }) {
  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);

  const toggleRoomActive = async (room) => {
    const next = !room.is_active;
    if (!next && !window.confirm(`Disable "${room.name}" so customers cannot book it on the website?`)) return;
    try {
      await updateAdminRoom(room.id, { is_active: next });
      onNotify(`${room.name} is now ${next ? 'enabled' : 'disabled'}.`, 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to update room status.', 'error');
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Delete "${room.name}" permanently?`)) return;
    try {
      await deleteAdminRoom(room.id);
      onNotify(`Removed "${room.name}".`, 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Cannot delete room.', 'error');
    }
  };

  const handleToggleOffer = async (offer) => {
    try {
      await updateAdminOffer(offer.id, { is_active: !offer.is_active });
      onNotify(`Offer "${offer.title}" updated.`, 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to update offer.', 'error');
    }
  };

  const handleDeleteOffer = async (offer) => {
    if (!window.confirm(`Delete offer "${offer.title}"?`)) return;
    try {
      await deleteAdminOffer(offer.id);
      onNotify('Offer deleted.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to delete offer.', 'error');
    }
  };

  return (
    <div className="admin-section" style={{ display: 'grid', gap: '22px' }}>
      {/* Rooms & Cottages */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Rooms &amp; Cottages ({rooms.length})</h2>
            <p>Changes published here appear immediately on the public Stay page and booking form.</p>
          </div>
          <button
            type="button"
            onClick={() => { setEditingRoom(null); setRoomFormOpen(true); }}
            className="admin-btn-primary"
          >
            + Add Room / Cottage
          </button>
        </div>

        <div className="admin-rooms-grid">
          {rooms.map((room) => (
            <div key={room.id} className="admin-room-item" style={{ opacity: room.is_active ? 1 : 0.7 }}>
              <div style={{ height: '160px', overflow: 'hidden', borderRadius: '12px', background: '#eee', position: 'relative' }}>
                {room.image ? (
                  <img src={resolveMediaUrl(room.image)} alt={room.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: '0.85rem' }}>No Photo</div>
                )}
                <span style={{
                  position: 'absolute', top: '10px', right: '10px', padding: '3px 10px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 700,
                  background: room.is_active ? '#e8f5e9' : '#ffebee', color: room.is_active ? '#1b5e20' : '#b71c1c'
                }}>
                  {room.is_active ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div style={{ marginTop: '12px' }}>
                <h3 style={{ margin: '0 0 4px', color: 'var(--forest)' }}>{room.name}</h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '6px' }}>
                  Base: <strong>{formatINR(room.price)}</strong>/night
                  {Number(room.weekend_price) > 0 && ` · Weekend/Holiday: ${formatINR(room.weekend_price)}`}
                  {' · '}Capacity: {room.capacity}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--forest)', marginBottom: '6px', fontWeight: 700 }}>
                  Rooms / Units in this category: {Number(room.total_rooms) || 1}
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.45, marginBottom: '10px' }}>{room.description}</p>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => { setEditingRoom(room); setRoomFormOpen(true); }} className="admin-chip-btn">Edit</button>
                  <button type="button" onClick={() => toggleRoomActive(room)} className="admin-chip-btn">
                    {room.is_active ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" onClick={() => handleDeleteRoom(room)} className="admin-chip-btn danger">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Special Offers & Packages */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Special Offers &amp; Packages ({offers.length})</h2>
            <p>Active offers are shown to visitors on the Homepage and Stay page.</p>
          </div>
          <button type="button" onClick={() => { setEditingOffer(null); setOfferFormOpen(true); }} className="admin-btn-primary">
            + Add Offer
          </button>
        </div>

        {offers.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No special offers added yet. Click &ldquo;+ Add Offer&rdquo; to create a seasonal package.</p>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {offers.map((offer) => (
              <div key={offer.id} style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <strong>{offer.title}</strong> {offer.discount_text && <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.84rem' }}>({offer.discount_text})</span>}
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {offer.description} {offer.code ? `· Code: ${offer.code}` : ''} {offer.valid_until ? `· Valid till ${offer.valid_until}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => handleToggleOffer(offer)} className={`admin-chip-btn ${offer.is_active ? 'green' : ''}`}>
                    {offer.is_active ? 'Active' : 'Paused'}
                  </button>
                  <button type="button" onClick={() => { setEditingOffer(offer); setOfferFormOpen(true); }} className="admin-chip-btn">Edit</button>
                  <button type="button" onClick={() => handleDeleteOffer(offer)} className="admin-chip-btn danger">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {roomFormOpen && (
        <RoomFormModal
          room={editingRoom}
          onClose={() => setRoomFormOpen(false)}
          onSaved={async (msg) => {
            onNotify(msg, 'success');
            setRoomFormOpen(false);
            await onReload();
            await onRefreshPublic();
          }}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}

      {offerFormOpen && (
        <OfferFormModal
          offer={editingOffer}
          onClose={() => setOfferFormOpen(false)}
          onSaved={async (msg) => {
            onNotify(msg, 'success');
            setOfferFormOpen(false);
            await onReload();
            await onRefreshPublic();
          }}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}
    </div>
  );
}

function RoomFormModal({ room, onClose, onSaved, onError }) {
  const [name, setName] = useState(room?.name || '');
  const [subtitle, setSubtitle] = useState(room?.subtitle || '');
  const [description, setDescription] = useState(room?.description || '');
  const [price, setPrice] = useState(String(room?.price || 3500));
  const [weekendPrice, setWeekendPrice] = useState(String(room?.weekend_price || ''));
  const [capacity, setCapacity] = useState(room?.capacity || '2 Guests');
  const [maxGuests, setMaxGuests] = useState(String(room?.maxGuests || 2));
  const [totalRooms, setTotalRooms] = useState(String(room?.total_rooms || 2));
  const [facilitiesText, setFacilitiesText] = useState(Array.isArray(room?.amenities) ? room.amenities.join(', ') : '');
  const [image, setImage] = useState(room?.image || '');
  const [isActive, setIsActive] = useState(room ? room.is_active : true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadAdminImage(file);
      setImage(res.url);
    } catch (err) {
      onError(err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        subtitle,
        description,
        price: Number(price) || 0,
        weekend_price: Number(weekendPrice) || 0,
        capacity,
        maxGuests: Number(maxGuests) || 2,
        total_rooms: Math.max(1, Math.min(100, parseInt(totalRooms, 10) || 2)),
        amenities: facilitiesText.split(',').map((s) => s.trim()).filter(Boolean),
        image,
        is_active: isActive
      };
      if (room) {
        await updateAdminRoom(room.id, payload);
        await onSaved(`Updated "${name}".`);
      } else {
        await createAdminRoom(payload);
        await onSaved(`Added "${name}".`);
      }
    } catch (err) {
      onError(err.message || 'Failed to save room.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2>{room ? `Edit ${room.name}` : 'Add New Room / Cottage'}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          <div className="admin-field full">
            <label>Room / Cottage Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bamboo Forest Cottage" />
          </div>
          <div className="admin-field full">
            <label>Short Tagline</label>
            <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="e.g. Garden-facing | Private sit-out" />
          </div>
          <div className="admin-field">
            <label>Base Price (INR / night) *</label>
            <input type="number" min="0" required value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Weekend / Holiday Price (INR)</label>
            <input type="number" min="0" value={weekendPrice} onChange={(e) => setWeekendPrice(e.target.value)} placeholder="Optional (same as base)" />
          </div>
          <div className="admin-field">
            <label>Capacity Label</label>
            <input type="text" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="e.g. 2-4 Guests" />
          </div>
          <div className="admin-field">
            <label>Max Guests</label>
            <input type="number" min="1" max="20" value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} />
          </div>
          <div className="admin-field full">
            <label>Total Rooms / Units in This Category *</label>
            <input type="number" min="1" max="100" required value={totalRooms} onChange={(e) => setTotalRooms(e.target.value)} />
            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginTop: '4px' }}>
              Example: set 2 if Garden View Cottage has 2 separate rooms. One confirmed booking blocks 1 room; remaining rooms stay open for other guests.
            </span>
          </div>
          <div className="admin-field full">
            <label>Facilities (comma separated)</label>
            <input type="text" value={facilitiesText} onChange={(e) => setFacilitiesText(e.target.value)} placeholder="King Size Bed, Attached Bathroom, Free Parking, 24/7 Hot Water" />
          </div>
          <div className="admin-field full">
            <label>Description</label>
            <textarea rows="3" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="admin-field full">
            <label>Room Photograph (Upload JPG/PNG/WEBP under 2 MB or paste URL)</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} disabled={uploading} />
              {uploading && <span style={{ fontSize: '0.82rem', color: 'var(--forest)' }}>Uploading...</span>}
            </div>
            <input type="text" value={image} onChange={(e) => setImage(e.target.value)} placeholder="/api/media/... or image URL" style={{ marginTop: '8px' }} />
            {image && (
              <img src={resolveMediaUrl(image)} alt="Room preview" style={{ marginTop: '8px', height: '120px', borderRadius: '10px', objectFit: 'cover' }} />
            )}
          </div>
          <div className="admin-field full">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} style={{ width: 'auto' }} />
              <span>Enable this room for bookings on the public website</span>
            </label>
          </div>
          <div className="admin-modal-actions full">
            <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || uploading} className="admin-btn-primary">{saving ? 'Saving...' : 'Save Room'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OfferFormModal({ offer, onClose, onSaved, onError }) {
  const [title, setTitle] = useState(offer?.title || '');
  const [discountText, setDiscountText] = useState(offer?.discount_text || '');
  const [description, setDescription] = useState(offer?.description || '');
  const [code, setCode] = useState(offer?.code || '');
  const [validUntil, setValidUntil] = useState(offer?.valid_until || '');
  const [isActive, setIsActive] = useState(offer ? Boolean(offer.is_active) : true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { title, discount_text: discountText, description, code, valid_until: validUntil, is_active: isActive };
      if (offer) {
        await updateAdminOffer(offer.id, payload);
        await onSaved('Offer updated.');
      } else {
        await createAdminOffer(payload);
        await onSaved('Offer created.');
      }
    } catch (err) {
      onError(err.message || 'Failed to save offer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2>{offer ? 'Edit Special Offer' : 'Add Special Offer / Package'}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          <div className="admin-field full">
            <label>Offer / Package Title *</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Monsoon Weekend Family Package" />
          </div>
          <div className="admin-field">
            <label>Badge / Discount Label</label>
            <input type="text" value={discountText} onChange={(e) => setDiscountText(e.target.value)} placeholder="e.g. 15% OFF or Includes Breakfast" />
          </div>
          <div className="admin-field">
            <label>Promo Code (optional)</label>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MONSOON15" />
          </div>
          <div className="admin-field">
            <label>Valid Until (DD/MM/YYYY)</label>
            <input type="text" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} placeholder="31/12/2026" />
          </div>
          <div className="admin-field full">
            <label>Description</label>
            <textarea rows="3" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explain what is included in this package..." />
          </div>
          <div className="admin-field full">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} style={{ width: 'auto' }} />
              <span>Publish offer on website</span>
            </label>
          </div>
          <div className="admin-modal-actions full">
            <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="admin-btn-primary">{saving ? 'Saving...' : 'Save Offer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
