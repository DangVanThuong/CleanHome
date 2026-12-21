'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { StaffProfileDto } from '@cleanhome/contracts';
import { StatusBadge } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

export default function StaffProfilePage() {
  const [profile, setProfile] = useState<StaffProfileDto | null>(null);
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await staffService.getMyProfile();
        if (!active) return;
        setProfile(data);
        setPhone(data.phone ?? '');
        setBio(data.bio ?? '');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải hồ sơ nhân viên.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await staffService.updateMyProfile({
        phone: phone.trim(),
        bio: bio.trim() ? bio.trim() : null,
      });
      setProfile(updated);
      setSuccess('Đã cập nhật hồ sơ thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <StaffShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Hồ sơ nhân viên</h1>

      {error && <div className="ch-alert-error">{error}</div>}
      {success && <div className="ch-alert-success">{success}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải hồ sơ...</div>
      ) : !profile ? null : (
        <div className="ch-card" style={{ maxWidth: '600px' }}>
          <div style={{ marginBottom: '14px' }}>
            <strong>{profile.fullName}</strong> ({profile.staffCode})
            <div className="ch-muted">Email: {profile.email}</div>
            <div className="ch-muted">
              Trạng thái: <StatusBadge status={profile.workStatus} />
            </div>
          </div>

          <form onSubmit={(e) => void handleSave(e)} style={{ display: 'grid', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', marginBottom: 4 }}>
                Số điện thoại
              </label>
              <input
                type="text"
                className="ch-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', marginBottom: 4 }}>
                Giới thiệu / Ghi chú cá nhân
              </label>
              <textarea
                className="ch-textarea"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <button type="submit" className="ch-btn ch-btn-primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </form>
        </div>
      )}
    </StaffShell>
  );
}
