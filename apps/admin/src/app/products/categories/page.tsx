'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ProductCategoryDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminProductCategoriesPage() {
  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminService.listProductCategories();
      setCategories(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh mục sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    try {
      await adminService.createProductCategory({ name: name.trim() });
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo danh mục.');
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Danh mục Sản phẩm</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="ch-card"
        style={{ display: 'flex', gap: '8px', marginBottom: '14px', maxWidth: '480px' }}
      >
        <input
          className="ch-input"
          placeholder="Tên danh mục sản phẩm mới..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button type="submit" className="ch-btn ch-btn-primary">
          Tạo
        </button>
      </form>
      {loading ? (
        <div className="ch-admin-loading">Đang tải danh mục...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên danh mục</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>{c.code}</td>
                  <td>{c.name}</td>
                  <td>
                    <span className="ch-badge">{c.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
