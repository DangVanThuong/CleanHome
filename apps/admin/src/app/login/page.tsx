'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAdminAuth } from '@/context/auth-context';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, loading } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu quản trị.');
      return;
    }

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
    <div className="ae-login-shell">
      <div className="ae-login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '22px' }}>
          <span className="ae-brand-mark" style={{ width: '42px', height: '42px', fontSize: '15px' }}>
            CH
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--ae-ink)' }}>
              CleanHome Admin
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--ae-muted)' }}>
              Không gian quản trị &amp; phân tích kinh doanh
            </p>
          </div>
        </div>

        {error ? (
          <div className="ch-alert-error" role="alert" style={{ marginBottom: '14px' }}>
            {error}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '14px' }}>
          <div>
            <label
              htmlFor="admin-email"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}
            >
              Email quản trị viên
            </label>
            <input
              id="admin-email"
              type="email"
              className="ch-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@cleanhome.local"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}
            >
              Mật khẩu
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                className="ch-input"
                style={{ paddingRight: '60px' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ae-muted)',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {showPassword ? 'Ẩn' : 'Hiện'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="ae-btn ae-btn-primary"
            style={{ width: '100%', minHeight: '44px', marginTop: '4px' }}
            disabled={submitting}
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống quản trị'}
          </button>
        </form>

        <p style={{ margin: '18px 0 0', fontSize: '12px', color: 'var(--ae-muted)', textAlign: 'center' }}>
          Yêu cầu tài khoản có quyền Quản trị viên (ADMIN).
        </p>
      </div>
    </div>
  );
}
