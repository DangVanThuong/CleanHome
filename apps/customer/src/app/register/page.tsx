'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandMark } from '@cleanhome/ui';
import { FormInput, PageContainer, PrimaryButton } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { ApiClientError } from '@/lib/api-error';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const errors: typeof fieldErrors = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Vui lòng nhập email hợp lệ.';
    }
    if (password.length < 8) {
      errors.password = 'Mật khẩu phải có ít nhất 8 ký tự.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setApiError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await register(email.trim(), password);
      setSuccessMsg('Đăng ký tài khoản thành công! Đang chuyển sang trang đăng nhập...');
      setTimeout(() => {
        router.replace('/login');
      }, 1000);
    } catch (err) {
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể đăng ký tài khoản. Vui lòng thử lại.',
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
          <h2>Tạo tài khoản CleanHome 2.0</h2>
          <p>
            Đặt lịch dịch vụ vệ sinh tại nhà và mua sắm sản phẩm làm sạch gia đình với bảng giá minh
            bạch.
          </p>
        </aside>

        <div className="ch-card ch-auth-card" style={{ margin: 0, maxWidth: 'none' }}>
          <h1 className="ch-card-title">Đăng ký tài khoản Khách hàng</h1>
          <p className="ch-card-subtitle">Tạo tài khoản CleanHome 2.0 miễn phí.</p>

          {apiError ? (
            <div className="ch-alert ch-alert-error" role="alert">
              {apiError}
            </div>
          ) : null}
          {successMsg ? (
            <div className="ch-alert ch-alert-success" role="status">
              {successMsg}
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
              placeholder="Tối thiểu 8 ký tự"
              error={fieldErrors.password}
              autoComplete="new-password"
              required
            />
            <FormInput
              label="Xác nhận mật khẩu"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu"
              error={fieldErrors.confirmPassword}
              autoComplete="new-password"
              required
            />
            <PrimaryButton type="submit" fullWidth disabled={submitting}>
              {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký'}
            </PrimaryButton>
          </form>

          <p className="ch-auth-footer">
            Đã có tài khoản?{' '}
            <Link href="/login" className="ch-text-link">
              Đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </PageContainer>
  );
}
