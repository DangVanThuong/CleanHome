'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ProductCategoryDto, ProductDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminProductCategoriesPage() {
  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<ProductCategoryDto | null>(null);
  const [editName, setEditName] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [categoryList, productList] = await Promise.all([
        adminService.listProductCategories({ includeInactive: true }),
        adminService.listProducts(1, 100),
      ]);
      setCategories(categoryList);
      setProducts(productList.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu danh mục.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => void load(), [load]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.createProductCategory({ name: name.trim() });
      setName('');
      setMessage('Đã tạo danh mục sản phẩm.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo danh mục.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdate(event: FormEvent) {
    event.preventDefault();
    if (!editing || !editName.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await adminService.updateProductCategory(editing.id, { name: editName.trim() });
      setEditing(null);
      setMessage('Đã cập nhật danh mục sản phẩm.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật danh mục.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(category: ProductCategoryDto) {
    const status = category.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE';
    try {
      await adminService.updateProductCategory(category.id, { status });
      setMessage(status === 'ACTIVE' ? 'Đã kích hoạt danh mục.' : 'Đã ẩn danh mục.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi trạng thái danh mục.');
    }
  }

  async function archive(category: ProductCategoryDto) {
    if (products.some((product) => product.categoryId === category.id)) {
      setError('Không thể ngừng danh mục vì vẫn còn sản phẩm đang sử dụng danh mục này.');
      return;
    }
    if (!window.confirm(`Ngừng danh mục “${category.name}”?`)) return;
    try {
      await adminService.deleteProductCategory(category.id);
      setMessage('Đã ngừng danh mục.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ngừng danh mục.');
    }
  }

  const counts = useMemo(() => {
    const result = new Map<number, number>();
    for (const product of products)
      result.set(product.categoryId, (result.get(product.categoryId) ?? 0) + 1);
    return result;
  }, [products]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? categories.filter(
          (item) =>
            item.name.toLowerCase().includes(query) || item.code.toLowerCase().includes(query),
        )
      : categories;
  }, [categories, search]);

  return (
    <AdminShell>
      <div className="ch-page-heading">
        <div>
          <h1>Danh mục sản phẩm</h1>
          <p className="ch-muted">Quản lý nhóm hàng hóa và trạng thái kinh doanh.</p>
        </div>
        <UiSearchInput
          value={search}
          onChange={setSearch}
          onClear={() => setSearch('')}
          placeholder="Tìm tên hoặc mã danh mục..."
          aria-label="Tìm danh mục sản phẩm"
        />
      </div>
      {error && (
        <div className="ch-alert-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="ch-alert-success" role="status">
          {message}
        </div>
      )}
      <form
        onSubmit={(event) => void handleCreate(event)}
        className="ch-card"
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <input
          className="ch-input"
          style={{ flex: '1 1 260px' }}
          placeholder="Tên danh mục mới"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <button className="ch-btn ch-btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Đang lưu...' : 'Thêm danh mục'}
        </button>
      </form>
      {editing && (
        <form
          onSubmit={(event) => void handleUpdate(event)}
          className="ch-card"
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: 16,
            background: 'var(--ch-surface-subtle)',
          }}
        >
          <strong style={{ flex: '1 1 180px' }}>Chỉnh sửa: {editing.code}</strong>
          <input
            className="ch-input"
            style={{ flex: '1 1 260px' }}
            value={editName}
            onChange={(event) => setEditName(event.target.value)}
            required
            aria-label="Tên danh mục chỉnh sửa"
          />
          <button className="ch-btn ch-btn-primary" type="submit" disabled={submitting}>
            Lưu thay đổi
          </button>
          <button
            className="ch-btn ch-btn-secondary"
            type="button"
            onClick={() => setEditing(null)}
          >
            Hủy
          </button>
        </form>
      )}
      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải danh mục..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có danh mục phù hợp. Hãy thử từ khóa khác hoặc tạo danh mục mới.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã danh mục</th>
                <th>Tên danh mục</th>
                <th>Số sản phẩm</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((category) => (
                <tr key={category.id}>
                  <td>
                    <code>{category.code}</code>
                  </td>
                  <td>
                    <strong>{category.name}</strong>
                  </td>
                  <td>{counts.get(category.id) ?? 0}</td>
                  <td>
                    <StatusBadge status={category.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className="ch-btn ch-btn-secondary"
                        type="button"
                        onClick={() => {
                          setEditing(category);
                          setEditName(category.name);
                        }}
                      >
                        Sửa
                      </button>
                      {category.status !== 'ARCHIVED' && (
                        <button
                          className="ch-btn ch-btn-secondary"
                          type="button"
                          onClick={() => void toggleStatus(category)}
                        >
                          {category.status === 'ACTIVE' ? 'Ẩn' : 'Kích hoạt'}
                        </button>
                      )}
                      {category.status !== 'ARCHIVED' && (
                        <button
                          className="ch-btn ch-btn-secondary"
                          type="button"
                          onClick={() => void archive(category)}
                        >
                          Ngừng
                        </button>
                      )}
                    </div>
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
