'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffProfileDto } from '@cleanhome/contracts';
import { StaffShell } from '@/components/staff-shell';
import {
  ErrorState,
  FormField,
  JobStatusBadge,
  LoadingState,
  PageHeader,
  Toast,
  formatDateVi,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
  }
  return fullName.slice(0, 2).toUpperCase() || 'NV';
}

export default function StaffProfilePage() {
  const [profile, setProfile] = useState<StaffProfileDto | null>(null);
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getMyProfile();
      setProfile(data);
      setPhone(data.phone ?? '');
      setBio(data.bio ?? '');
      setAvatarUrl(data.avatarUrl ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải hồ sơ nhân viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setToast(null);

    if (!phone.trim()) {
      setToast({ type: 'error', message: 'Số điện thoại không được để trống.' });
      return;
    }

    setSaving(true);
    try {
      const updated = await staffService.updateMyProfile({
        phone: phone.trim(),
        bio: bio.trim() ? bio.trim() : null,
        avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
      });
      setProfile(updated);
      setPhone(updated.phone ?? '');
      setBio(updated.bio ?? '');
      setAvatarUrl(updated.avatarUrl ?? '');
      setToast({ type: 'success', message: 'Đã cập nhật thông tin hồ sơ thành công.' });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <StaffShell>
      <PageHeader
        eyebrow="Tài khoản nhân viên"
        title="Hồ sơ cá nhân"
        subtitle="Xem thông tin định danh nhân viên và cập nhật số điện thoại, giới thiệu cá nhân."
      />

      {toast ? (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      ) : null}

      {loading ? (
        <LoadingState label="Đang tải hồ sơ nhân viên..." />
      ) : error || !profile ? (
        <ErrorState
          message={error ?? 'Không tìm thấy hồ sơ nhân viên.'}
          onRetry={() => void loadProfile()}
        />
      ) : (
        <div className="sw-split-2">
          {/* Left: Identity & Account Information */}
          <div style={{ display: 'grid', gap: '16px' }}>
            <section className="sw-card" style={{ display: 'grid', gap: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div
                  className="sw-avatar"
                  style={{ width: '68px', height: '68px', fontSize: '22px' }}
                >
                  {profile.avatarUrl ? (
                    <img src={profile.avatarUrl} alt={profile.fullName} />
                  ) : (
                    getInitials(profile.fullName)
                  )}
                </div>
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                      {profile.fullName}
                    </h2>
                    <JobStatusBadge status={profile.workStatus} />
                  </div>
                  <div className="sw-mono" style={{ fontSize: '13.5px', color: 'var(--sw-primary)', fontWeight: 700, marginTop: '4px' }}>
                    Mã nhân viên: {profile.staffCode}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--sw-muted)', marginTop: '2px' }}>
                    {profile.email || 'Chưa cập nhật email'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--sw-border)',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)' }}>Khu vực phụ trách</div>
                  <strong style={{ fontSize: '14px' }}>{profile.serviceZone || '—'}</strong>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)' }}>Kinh nghiệm</div>
                  <strong style={{ fontSize: '14px' }}>{profile.experienceYears} năm</strong>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)' }}>Ngày gia nhập</div>
                  <strong className="sw-mono" style={{ fontSize: '14px' }}>
                    {formatDateVi(profile.joinedAt)}
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)' }}>Xác minh hồ sơ</div>
                  <div style={{ marginTop: '2px' }}>
                    <JobStatusBadge status={profile.verificationStatus} />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)' }}>Trạng thái nhận việc</div>
                  <strong style={{ fontSize: '14px', color: profile.isAcceptingJobs ? 'var(--sw-success)' : 'var(--sw-muted)' }}>
                    {profile.isAcceptingJobs ? 'Đang mở nhận việc' : 'Tạm ngưng nhận việc'}
                  </strong>
                </div>
              </div>
            </section>

            {profile.skills && profile.skills.length > 0 ? (
              <section className="sw-card" style={{ display: 'grid', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                  Kỹ năng chuyên môn ({profile.skills.length})
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {profile.skills.map((sk) => (
                    <span
                      key={sk.id}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        background: 'var(--sw-primary-tint)',
                        border: '1px solid var(--sw-primary-border)',
                        color: 'var(--sw-primary)',
                        fontSize: '13px',
                        fontWeight: 600,
                      }}
                    >
                      {sk.name}
                      {sk.proficiencyLevel ? ` · ${sk.proficiencyLevel}` : ''}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {/* Right: Editable Contact & Bio Form (PATCH /staff/me) */}
          <section className="sw-card">
            <h2 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 800 }}>
              Cập nhật thông tin liên hệ
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: 'var(--sw-muted)' }}>
              Bạn có thể tự cập nhật số điện thoại, ảnh đại diện và ghi chú giới thiệu.
            </p>

            <form onSubmit={(e) => void handleSave(e)} style={{ display: 'grid', gap: '14px' }}>
              <FormField id="staff-phone" label="Số điện thoại" required>
                <input
                  id="staff-phone"
                  type="tel"
                  className="sw-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901234567"
                  required
                />
              </FormField>

              <FormField
                id="staff-avatar-url"
                label="Đường dẫn ảnh đại diện (URL)"
                hint="Để trống nếu muốn dùng ký tự viết tắt mặc định."
              >
                <input
                  id="staff-avatar-url"
                  type="url"
                  className="sw-input"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                />
              </FormField>

              <FormField id="staff-bio" label="Giới thiệu / Ghi chú cá nhân">
                <textarea
                  id="staff-bio"
                  className="sw-textarea"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Nhập kinh nghiệm hoặc ghi chú công việc của bạn..."
                />
              </FormField>

              <button
                type="submit"
                className="sw-btn sw-btn-primary sw-btn-block"
                disabled={saving}
              >
                {saving ? 'Đang lưu thay đổi...' : 'Lưu thay đổi'}
              </button>
            </form>
          </section>
        </div>
      )}
    </StaffShell>
  );
}
