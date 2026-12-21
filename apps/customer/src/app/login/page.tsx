'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BrandMark } from '@cleanhome/ui';
import { FormInput, Loading, PageContainer, PrimaryButton } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { ApiClientError } from '@/lib/api-error';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const errors: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Vui lòng nhập email hợp lệ.';
    }
    if (!password || password.length < 6) {
      errors.password = 'Mật khẩu phải có ít nhất 6 ký tự.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setApiError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      const redirect = searchParams.get('redirect');
      const safeRedirect = redirect && redirect.startsWith('/') ? redirect : '/profile';
      router.replace(safeRedirect);
    } catch (err) {
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer className="ch-auth-wrap">
      <div className="ch-auth-split">
        <aside className="ch-auth-brand-panel">
          <BrandMark portalLabel="Customer" inverted />
          <h2>Không gian sống sạch sẽ, đặt lịch chủ động.</h2>
          <p>
            Quản lý riêng đơn dịch vụ vệ sinh tại nhà và đơn mua sản phẩm làm sạch gia đình trên
            cùng một tài khoản.
          </p>
        </aside>

        <div className="ch-card ch-auth-card" style={{ margin: 0, maxWidth: 'none' }}>
          <h1 className="ch-card-title">Đăng nhập CleanHome</h1>
          <p className="ch-card-subtitle">
            Đăng nhập để đặt lịch vệ sinh và mua sắm sản phẩm chính hãng.
          </p>

          {apiError ? (
            <div className="ch-alert ch-alert-error" role="alert">
              {apiError}
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <FormInput
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              error={fieldErrors.email}
              autoComplete="email"
              required
            />
            <FormInput
              label="Mật khẩu"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              error={fieldErrors.password}
              autoComplete="current-password"
              required
            />
            <div className="ch-auth-row">
              <Link href="/forgot-password" className="ch-text-link">
                Quên mật khẩu?
              </Link>
            </div>
            <PrimaryButton type="submit" fullWidth disabled={submitting}>
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </PrimaryButton>
          </form>

          <p className="ch-auth-footer">
            Chưa có tài khoản?{' '}
            <Link href="/register" className="ch-text-link">
              Đăng ký ngay
            </Link>
          </p>
        </div>
      </div>
    </PageContainer>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LoginForm />
    </Suspense>
  );
}
