'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { FormInput, PageContainer, PrimaryButton } from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { authService } from '@/services/auth.service';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Vui lòng nhập email hợp lệ.');
      return;
    }
    setEmailError(undefined);
    setApiError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await authService.forgotPassword(email.trim());
      setSuccessMsg(res.message || 'Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi.');
    } catch (err) {
      setApiError(err instanceof ApiClientError ? err.message : 'Không thể gửi yêu cầu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer className="ch-auth-wrap">
      <div className="ch-card ch-auth-card">
        <h1 className="ch-card-title">Quên mật khẩu</h1>
        <p className="ch-card-subtitle">Nhập email đăng ký để nhận mã đặt lại mật khẩu.</p>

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
            error={emailError}
            required
          />
          <PrimaryButton type="submit" fullWidth disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu đặt lại mật khẩu'}
          </PrimaryButton>
        </form>

        <p className="ch-auth-footer">
          Đã có mã đặt lại?{' '}
          <Link href="/reset-password" className="ch-text-link">
            Đặt lại mật khẩu
          </Link>
        </p>
      </div>
    </PageContainer>
  );
}
