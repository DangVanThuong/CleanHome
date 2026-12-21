'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { UserGender, UserProfileDto } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import {
  ErrorState,
  FormInput,
  FormSelect,
  Loading,
  PageContainer,
  PrimaryButton,
  SectionHeading,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { userService } from '@/services/user.service';

const GENDER_OPTIONS = [
  { value: 'UNSPECIFIED', label: 'Chưa xác định' },
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
] as const;

function ProfileContent() {
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<UserGender>('UNSPECIFIED');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [fieldErrors, setFieldErrors] = useState<{ fullName?: string; phone?: string }>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await userService.getMyProfile();
      setProfile(data);
      setFullName(data.fullName ?? '');
      setPhone(data.phone ?? '');
      setDateOfBirth(data.dateOfBirth ?? '');
      setGender(data.gender ?? 'UNSPECIFIED');
      setAvatarUrl(data.avatarUrl ?? '');
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Không thể tải hồ sơ cá nhân.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const errors: { fullName?: string; phone?: string } = {};
    if (fullName.trim().length < 2) {
      errors.fullName = 'Họ tên phải có ít nhất 2 ký tự.';
    }
    if (phone.trim() && !/^(?:\+84|0)\d{8,11}$/.test(phone.trim().replace(/[\s.-]/g, ''))) {
      errors.phone = 'Số điện thoại không hợp lệ (ví dụ: 0901234567).';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaveError(null);
    setSaveSuccess(null);
    setSaving(true);
    try {
      const updated = await userService.updateMyProfile({
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.trim() : null,
        dateOfBirth: dateOfBirth.trim() ? dateOfBirth.trim() : null,
        gender,
        avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
      });
      setProfile(updated);
      setSaveSuccess('Cập nhật hồ sơ cá nhân thành công.');
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : 'Cập nhật hồ sơ thất bại.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageContainer className="ch-page-pad">
        <Loading label="Đang tải hồ sơ cá nhân..." />
      </PageContainer>
    );
  }

  if (loadError) {
    return (
      <PageContainer className="ch-page-pad">
        <ErrorState message={loadError} onRetry={() => void loadProfile()} />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Hồ sơ cá nhân"
        subtitle={profile ? `Mã khách hàng: ${profile.userCode} • ${profile.email}` : undefined}
        action={
          <Link href="/addresses" className="ch-btn ch-btn-secondary">
            Quản lý sổ địa chỉ
          </Link>
        }
      />

      <div className="ch-card ch-profile-card">
        {saveError ? (
          <div className="ch-alert ch-alert-error" role="alert">
            {saveError}
          </div>
        ) : null}
        {saveSuccess ? (
          <div className="ch-alert ch-alert-success" role="status">
            {saveSuccess}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="ch-form-grid">
            <FormInput
              label="Họ và tên"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={fieldErrors.fullName}
              required
            />
            <FormInput
              label="Số điện thoại"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
              error={fieldErrors.phone}
            />
            <FormInput
              label="Ngày sinh"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
            <FormSelect
              label="Giới tính"
              value={gender}
              onChange={(e) => setGender(e.target.value as UserGender)}
              options={GENDER_OPTIONS}
            />
          </div>

          <FormInput
            label="Ảnh đại diện (URL)"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
          />

          <PrimaryButton type="submit" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </PrimaryButton>
        </form>
      </div>
    </PageContainer>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  );
}
