'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { BrandMark } from '@cleanhome/ui';
import { useAdminAuth } from '@/context/auth-context';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, loading } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, loading, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '20px',
        padding: '16px',
        background: 'var(--ch-navy)',
      }}
    >
      <BrandMark portalLabel="Admin" inverted />
      <div className="ch-card" style={{ width: '100%', maxWidth: '400px', padding: '24px' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: '20px', color: 'var(--ch-ink)' }}>
          Đăng nhập Quản trị
        </h1>
        <p className="ch-muted" style={{ margin: '0 0 16px' }}>
          Sử dụng tài khoản Quản trị viên (ADMIN) để vận hành hệ thống
        </p>

        {error && <div className="ch-alert-error">{error}</div>}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label
              htmlFor="admin-email"
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}
            >
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              className="ch-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label
              htmlFor="admin-password"
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}
            >
              Mật khẩu
            </label>
            <input
              id="admin-password"
              type="password"
              className="ch-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
