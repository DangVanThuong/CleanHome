'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useStaffAuth } from '@/context/auth-context';
import { FormField, Toast } from '@/components/ui/staff-primitives';

export default function StaffLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, loading } = useStaffAuth();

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
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="sw-login-shell">
      <div className="sw-login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '22px' }}>
          <span className="sw-brand-mark" style={{ width: '42px', height: '42px', fontSize: '15px' }}>
            CH
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--sw-ink)' }}>
              CleanHome Staff
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--sw-muted)' }}>
              Cổng làm việc nhân viên hiện trường
            </p>
          </div>
        </div>

        {error ? <Toast type="error" message={error} onClose={() => setError(null)} /> : null}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '16px' }}>
          <FormField id="staff-email" label="Email nhân viên" required>
            <input
              id="staff-email"
              type="email"
              className="sw-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@cleanhome.local"
              autoComplete="email"
              required
            />
          </FormField>

          <FormField id="staff-password" label="Mật khẩu" required>
            <div className="sw-password-wrap">
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                className="sw-input"
                style={{ paddingRight: '64px' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="sw-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? 'Ẩn' : 'Hiện'}
              </button>
            </div>
          </FormField>

          <button
            type="submit"
            className="sw-btn sw-btn-primary sw-btn-block"
            style={{ marginTop: '4px', minHeight: '46px' }}
            disabled={submitting}
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập vào không gian làm việc'}
          </button>
        </form>

        <p
          style={{
            margin: '20px 0 0',
            fontSize: '12.5px',
            color: 'var(--sw-muted)',
            textAlign: 'center',
          }}
        >
          Chỉ dành cho tài khoản có quyền nhân viên (STAFF).
        </p>
      </div>
    </div>
  );
}
