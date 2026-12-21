'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { UserProfileDto } from '@cleanhome/contracts';
import { StatusBadge } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminCustomersPage() {
  const [users, setUsers] = useState<UserProfileDto[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserProfileDto | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listUsers({
        page,
        limit: 15,
        search: searchInput.trim() || undefined,
        status: statusFilter || undefined,
      });
      setUsers(res.items);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách khách hàng.');
    } finally {
      setLoading(false);
    }
  }, [page, searchInput, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    void loadUsers();
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Khách hàng</h1>

      <form
        onSubmit={(e) => handleSearch(e)}
        className="ch-card"
        style={{
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <input
          className="ch-input"
          style={{ maxWidth: '280px' }}
          placeholder="Tìm theo tên, email, SĐT..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          className="ch-select"
          style={{ maxWidth: '170px' }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="LOCKED">Đã khóa</option>
          <option value="INACTIVE">Ngừng hoạt động</option>
        </select>
        <button type="submit" className="ch-btn ch-btn-primary">
          Tìm kiếm
        </button>
      </form>

      {error && <div className="ch-alert-error">{error}</div>}

      {selectedUser && (
        <div className="ch-card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '16px' }}>
              Chi tiết: {selectedUser.fullName} ({selectedUser.userCode})
            </h2>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setSelectedUser(null)}
            >
              Đóng
            </button>
          </div>
          <p className="ch-muted" style={{ marginTop: '8px' }}>
            Email: {selectedUser.email} • SĐT: {selectedUser.phone ?? 'Chưa cập nhật'} • Vai trò:{' '}
            {selectedUser.role === 'ADMIN'
              ? 'Quản trị viên'
              : selectedUser.role === 'STAFF'
                ? 'Nhân viên'
                : 'Khách hàng'}{' '}
            • Trạng thái: <StatusBadge status={selectedUser.status} />
          </p>
        </div>
      )}

      {loading ? (
        <div className="ch-admin-loading">Đang tải danh sách khách hàng...</div>
      ) : users.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Không tìm thấy người dùng nào phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Họ tên</th>
                <th>Địa chỉ email</th>
                <th>SĐT</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.userCode}</strong>
                  </td>
                  <td>{u.fullName}</td>
                  <td>{u.email}</td>
                  <td>{u.phone ?? '—'}</td>
                  <td>
                    {u.role === 'ADMIN'
                      ? 'Quản trị viên'
                      : u.role === 'STAFF'
                        ? 'Nhân viên'
                        : 'Khách hàng'}
                  </td>
                  <td>
                    <StatusBadge status={u.status} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ch-btn ch-btn-secondary"
                      onClick={() => setSelectedUser(u)}
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div
              style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '12px' }}
            >
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </button>
              <span style={{ alignSelf: 'center', fontSize: '13px' }}>
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
