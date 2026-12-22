import { useState } from 'react';
import {
  addAdminGalleryImage,
  deleteAdminGalleryImage,
  resolveMediaUrl,
  updateAdminGalleryImage,
  updateAdminSiteContent,
  uploadAdminImage
} from '../../services/api';

const GALLERY_CATEGORIES = ['Resort', 'Cottages', 'Nature', 'Swimming Pool', 'Activities', 'Food'];

export default function AdminWebsiteTab({ siteContent, gallery, onReload, onNotify, onRefreshPublic }) {
  const [homeForm, setHomeForm] = useState(siteContent.home || {});
  const [aboutForm, setAboutForm] = useState({
    ...(siteContent.about || {}),
    facilitiesText: Array.isArray(siteContent.about?.facilities) ? siteContent.about.facilities.join(', ') : ''
  });
  const [savingHome, setSavingHome] = useState(false);
  const [savingAbout, setSavingAbout] = useState(false);
  const [uploadingField, setUploadingField] = useState('');

  // New gallery photo form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Resort');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [addingPhoto, setAddingPhoto] = useState(false);

  const handleUploadFor = async (field, file) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const res = await uploadAdminImage(file);
      if (field === 'hero') setHomeForm((p) => ({ ...p, heroBannerUrl: res.url }));
      else if (field === 'welcome') setHomeForm((p) => ({ ...p, welcomeImageUrl: res.url }));
      else if (field === 'gallery_new') setNewImageUrl(res.url);
      onNotify('Image uploaded. Click Save/Add to publish it.', 'success');
    } catch (err) {
      onNotify(err.message || 'Image upload failed.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleReplaceGalleryPhoto = async (photo, file) => {
    if (!file) return;
    setUploadingField(`replace-${photo.id}`);
    try {
      const res = await uploadAdminImage(file);
      await updateAdminGalleryImage(photo.id, { image_url: res.url });
      onNotify('Gallery photograph replaced on live website.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to replace photo.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const saveHome = async (e) => {
    e.preventDefault();
    setSavingHome(true);
    try {
      await updateAdminSiteContent('home', homeForm);
      onNotify('Homepage banner and text published to live website.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to save homepage content.', 'error');
    } finally {
      setSavingHome(false);
    }
  };

  const saveAbout = async (e) => {
    e.preventDefault();
    setSavingAbout(true);
    try {
      const facilities = aboutForm.facilitiesText.split(',').map((s) => s.trim()).filter(Boolean);
      await updateAdminSiteContent('about', {
        storyTitle: aboutForm.storyTitle,
        storyDescription: aboutForm.storyDescription,
        tourTitle: aboutForm.tourTitle,
        tourDescription: aboutForm.tourDescription,
        facilities
      });
      onNotify('About Us & Resort Facilities published to live website.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to save About Us content.', 'error');
    } finally {
      setSavingAbout(false);
    }
  };

  const handleAddGallery = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newImageUrl.trim()) {
      onNotify('Please upload or enter an image and provide a title.', 'error');
      return;
    }
    setAddingPhoto(true);
    try {
      await addAdminGalleryImage({ title: newTitle.trim(), category: newCategory, image_url: newImageUrl.trim() });
      setNewTitle('');
      setNewImageUrl('');
      onNotify('Photo added to live gallery.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to add photo.', 'error');
    } finally {
      setAddingPhoto(false);
    }
  };

  const handleDeleteGallery = async (photo) => {
    if (!window.confirm(`Delete "${photo.title}" from the website gallery?`)) return;
    try {
      await deleteAdminGalleryImage(photo.id);
      onNotify('Gallery photo deleted.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to delete photo.', 'error');
    }
  };

  return (
    <div className="admin-section" style={{ display: 'grid', gap: '22px' }}>
      {/* Homepage Banners & Text */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Homepage Banner &amp; Welcome Text</h2>
            <p>Update the main homepage headline, banner image, and welcome section.</p>
          </div>
        </div>
        <form onSubmit={saveHome} className="admin-form-grid">
          <div className="admin-field">
            <label>Hero Main Title</label>
            <input type="text" value={homeForm.heroTitle || ''} onChange={(e) => setHomeForm({ ...homeForm, heroTitle: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Hero Subtitle</label>
            <input type="text" value={homeForm.heroSubtitle || ''} onChange={(e) => setHomeForm({ ...homeForm, heroSubtitle: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Hero Description</label>
            <textarea rows="2" value={homeForm.heroDescription || ''} onChange={(e) => setHomeForm({ ...homeForm, heroDescription: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Hero Banner Photograph (JPG/PNG/WEBP under 2 MB)</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleUploadFor('hero', e.target.files?.[0])} disabled={uploadingField === 'hero'} />
            <input type="text" value={homeForm.heroBannerUrl || ''} onChange={(e) => setHomeForm({ ...homeForm, heroBannerUrl: e.target.value })} style={{ marginTop: '6px' }} />
            {homeForm.heroBannerUrl && (
              <img src={resolveMediaUrl(homeForm.heroBannerUrl)} alt="Hero preview" style={{ marginTop: '8px', height: '120px', borderRadius: '10px', objectFit: 'cover' }} />
            )}
          </div>
          <div className="admin-field">
            <label>Welcome Heading</label>
            <input type="text" value={homeForm.welcomeTitle || ''} onChange={(e) => setHomeForm({ ...homeForm, welcomeTitle: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Property Size Badge</label>
            <input type="text" value={homeForm.propertySize || ''} onChange={(e) => setHomeForm({ ...homeForm, propertySize: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Welcome Text</label>
            <textarea rows="3" value={homeForm.welcomeDescription || ''} onChange={(e) => setHomeForm({ ...homeForm, welcomeDescription: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Welcome Section Photo</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleUploadFor('welcome', e.target.files?.[0])} disabled={uploadingField === 'welcome'} />
            <input type="text" value={homeForm.welcomeImageUrl || ''} onChange={(e) => setHomeForm({ ...homeForm, welcomeImageUrl: e.target.value })} style={{ marginTop: '6px' }} />
            {homeForm.welcomeImageUrl && (
              <img src={resolveMediaUrl(homeForm.welcomeImageUrl)} alt="Welcome preview" style={{ marginTop: '8px', height: '120px', borderRadius: '10px', objectFit: 'cover' }} />
            )}
          </div>
          <div className="admin-modal-actions full">
            <button type="submit" disabled={savingHome} className="admin-btn-primary">
              {savingHome ? 'Publishing...' : 'Publish Homepage Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* About Us & Facilities */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>About Us &amp; Resort Facilities</h2>
            <p>Edit your story and key resort highlights shown on the About page.</p>
          </div>
        </div>
        <form onSubmit={saveAbout} className="admin-form-grid">
          <div className="admin-field full">
            <label>About Us Heading</label>
            <input type="text" value={aboutForm.storyTitle || ''} onChange={(e) => setAboutForm({ ...aboutForm, storyTitle: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>About Us Description</label>
            <textarea rows="3" value={aboutForm.storyDescription || ''} onChange={(e) => setAboutForm({ ...aboutForm, storyDescription: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Resort Facilities (comma separated)</label>
            <input type="text" value={aboutForm.facilitiesText || ''} onChange={(e) => setAboutForm({ ...aboutForm, facilitiesText: e.target.value })} placeholder="Swimming Pool, Evening Campfire, Rain Dance Setup, Home-Cooked Meals" />
          </div>
          <div className="admin-modal-actions full">
            <button type="submit" disabled={savingAbout} className="admin-btn-primary">
              {savingAbout ? 'Publishing...' : 'Publish About Us'}
            </button>
          </div>
        </form>
      </div>

      {/* Gallery Management */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Gallery Photographs ({gallery.length})</h2>
            <p>Upload new photographs, replace existing ones, or remove old photos.</p>
          </div>
        </div>

        <form onSubmit={handleAddGallery} style={{ background: 'var(--cream)', border: '1px solid var(--border)', borderRadius: '14px', padding: '14px', marginBottom: '18px' }}>
          <strong style={{ display: 'block', marginBottom: '10px', color: 'var(--forest)' }}>Add New Gallery Photo</strong>
          <div className="admin-form-grid">
            <div className="admin-field">
              <label>Photo Title / Caption *</label>
              <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Evening view of cottages" />
            </div>
            <div className="admin-field">
              <label>Category</label>
              <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                {GALLERY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="admin-field full">
              <label>Upload Photograph (JPG/PNG/WEBP under 2 MB)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleUploadFor('gallery_new', e.target.files?.[0])} disabled={uploadingField === 'gallery_new'} />
              <input type="text" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} placeholder="Uploaded URL or paste /image.jpeg" style={{ marginTop: '6px' }} />
              {newImageUrl && (
                <img src={resolveMediaUrl(newImageUrl)} alt="New photo preview" style={{ marginTop: '8px', height: '110px', borderRadius: '10px', objectFit: 'cover' }} />
              )}
            </div>
            <div className="admin-modal-actions full">
              <button type="submit" disabled={addingPhoto || uploadingField === 'gallery_new'} className="admin-btn-primary">
                {addingPhoto ? 'Adding...' : '+ Add Photo to Gallery'}
              </button>
            </div>
          </div>
        </form>

        <div className="admin-rooms-grid">
          {gallery.map((photo) => (
            <div key={photo.id} className="admin-room-item">
              <div style={{ height: '150px', overflow: 'hidden', borderRadius: '10px', background: '#eee' }}>
                <img src={resolveMediaUrl(photo.image_url)} alt={photo.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ marginTop: '10px' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase' }}>{photo.category}</span>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: '8px' }}>{photo.title}</div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="admin-chip-btn" style={{ cursor: 'pointer' }}>
                    {uploadingField === `replace-${photo.id}` ? 'Replacing...' : 'Replace Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => handleReplaceGalleryPhoto(photo, e.target.files?.[0])}
                    />
                  </label>
                  <button type="button" onClick={() => handleDeleteGallery(photo)} className="admin-chip-btn danger">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
