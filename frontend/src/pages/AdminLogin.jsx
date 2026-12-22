import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminLogin } from '../services/api';
import { useSiteConfig } from '../context/SiteConfigContext';
import { LockIcon, AlertIcon, EyeIcon, EyeOffIcon } from '../components/Icons';

export default function AdminLogin() {
  const { settings } = useSiteConfig();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await adminLogin(username.trim(), password);
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Invalid username/email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', background: 'var(--cream)' }}>
      <div style={{ maxWidth: '430px', width: '100%', background: '#fff', padding: '36px 28px', borderRadius: '24px', border: '1px solid var(--border)', boxShadow: '0 15px 35px rgba(23,61,43,0.08)' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ width: '3.5rem', height: '3.5rem', margin: '0 auto 12px', borderRadius: '50%', background: 'hsl(130 52% 35% / 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--forest)' }}>
            <LockIcon size={24} />
          </div>
          <span style={{ color: 'var(--gold)', letterSpacing: '1.8px', textTransform: 'uppercase', fontSize: '0.72rem', fontWeight: 700 }}>
            {settings.name}
          </span>
          <h1 style={{ fontFamily: "'Playfair Display', serif", color: 'var(--forest)', fontSize: '1.75rem', marginTop: '4px' }}>
            Owner Admin Login
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: '4px' }}>
            Sign in with your resort admin username or email.
          </p>
        </div>

        {error && (
          <div role="alert" style={{ background: '#ffebee', color: '#c62828', padding: '10px 14px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '18px', borderLeft: '4px solid #c62828', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: '1.1rem' }}>
            <label htmlFor="admin-username" style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', color: 'var(--forest)', marginBottom: '6px' }}>
              Username or Email
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin or resort email"
              required
              style={{ width: '100%', padding: '12px 14px', borderRadius: '10px', border: '1px solid #d5d9d5', fontSize: '16px' }}
            />
          </div>

          <div style={{ marginBottom: '1.4rem' }}>
            <label htmlFor="admin-password" style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', color: 'var(--forest)', marginBottom: '6px' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                style={{ width: '100%', padding: '12px 44px 12px 14px', borderRadius: '10px', border: '1px solid #d5d9d5', fontSize: '16px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)',
                  background: 'transparent', color: 'var(--muted)', width: '34px', height: '34px',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px'
                }}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="primary-btn"
            style={{ width: '100%', borderRadius: '10px', padding: '13px', fontSize: '0.95rem', opacity: isLoading ? 0.75 : 1 }}
          >
            {isLoading ? 'Signing in...' : 'Sign In to Admin Panel'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '18px' }}>
          <Link to="/" style={{ fontSize: '0.84rem', color: 'var(--forest)', fontWeight: 600 }}>
            &larr; Back to {settings.name} Website
          </Link>
        </div>
      </div>
    </main>
  );
}
