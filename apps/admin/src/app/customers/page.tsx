'use client';

import { useState, type FormEvent } from 'react';
import type { UserProfileDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminCustomersPage() {
  const [userIdInput, setUserIdInput] = useState('');
  const [customer, setCustomer] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const id = Number(userIdInput);
    if (!Number.isInteger(id) || id <= 0) {
      setError('Vui lòng nhập User ID hợp lệ.');
      return;
    }
    setLoading(true);
    setError(null);
    setCustomer(null);
    try {
      const data = await adminService.getUserById(id);
      setCustomer(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tìm thấy khách hàng.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Khách hàng</h1>
      <p className="ch-muted" style={{ marginBottom: '12px' }}>
        Tra cứu hồ sơ khách hàng theo ID qua API <code>GET /api/v1/users/:id</code> (User Service
        hiện chưa cung cấp API liệt kê toàn bộ danh sách khách hàng).
      </p>

      <form
        onSubmit={(e) => void handleLookup(e)}
        className="ch-card"
        style={{ display: 'flex', gap: '8px', maxWidth: '420px', marginBottom: '16px' }}
      >
        <input
          type="number"
          className="ch-input"
          placeholder="Nhập User ID..."
          value={userIdInput}
          onChange={(e) => setUserIdInput(e.target.value)}
          required
        />
        <button type="submit" className="ch-btn ch-btn-primary" disabled={loading}>
          {loading ? 'Đang tìm...' : 'Tra cứu'}
        </button>
      </form>

      {error && <div className="ch-alert-error">{error}</div>}
      {customer && (
        <div className="ch-card" style={{ maxWidth: '520px' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '16px' }}>{customer.fullName}</h2>
          <p className="ch-muted">Mã: {customer.userCode}</p>
          <p className="ch-muted">Email: {customer.email}</p>
          <p className="ch-muted">Số điện thoại: {customer.phone ?? 'Chưa cập nhật'}</p>
          <p className="ch-muted">Trạng thái: {customer.status}</p>
        </div>
      )}
    </AdminShell>
  );
}
