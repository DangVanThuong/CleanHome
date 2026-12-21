'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormInput, Loading, PageContainer, PrimaryButton } from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { authService } from '@/services/auth.service';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    token?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const errors: typeof fieldErrors = {};
    if (!token.trim()) errors.token = 'Vui lòng nhập mã đặt lại mật khẩu.';
    if (newPassword.length < 8) errors.newPassword = 'Mật khẩu mới phải có ít nhất 8 ký tự.';
    if (confirmPassword !== newPassword) errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setApiError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await authService.resetPassword(token.trim(), newPassword);
      setSuccessMsg('Đặt lại mật khẩu thành công! Đang chuyển sang trang đăng nhập...');
      setTimeout(() => {
        router.replace('/login');
      }, 1000);
    } catch (err) {
      setApiError(err instanceof ApiClientError ? err.message : 'Đặt lại mật khẩu thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer className="ch-auth-wrap">
      <div className="ch-card ch-auth-card">
        <h1 className="ch-card-title">Đặt lại mật khẩu</h1>
        <p className="ch-card-subtitle">Nhập mã xác nhận và mật khẩu mới.</p>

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
            label="Mã đặt lại mật khẩu (Token)"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Dán mã token"
            error={fieldErrors.token}
            required
          />
          <FormInput
            label="Mật khẩu mới"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            error={fieldErrors.newPassword}
            required
          />
          <FormInput
            label="Xác nhận mật khẩu mới"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            error={fieldErrors.confirmPassword}
            required
          />
          <PrimaryButton type="submit" fullWidth disabled={submitting}>
            {submitting ? 'Đang cập nhật...' : 'Xác nhận đặt lại mật khẩu'}
          </PrimaryButton>
        </form>

        <p className="ch-auth-footer">
          <Link href="/login" className="ch-text-link">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </PageContainer>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
