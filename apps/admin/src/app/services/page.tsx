'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { CatalogCategoryDto, CatalogServiceDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminServicesPage() {
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [categories, setCategories] = useState<CatalogCategoryDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [name, setName] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [unitLabel, setUnitLabel] = useState('gói');
  const [shortDescription, setShortDescription] = useState('');

  // Edit form
  const [editingService, setEditingService] = useState<CatalogServiceDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'HIDDEN' | 'INACTIVE'>('ACTIVE');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [svcRes, catList] = await Promise.all([
        adminService.listServices(1, 50),
        adminService.listServiceCategories(),
      ]);
      setServices(svcRes.items);
      setCategories(catList);
      if (catList.length > 0 && categoryId === 0) {
        setCategoryId(catList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openEdit(svc: CatalogServiceDto) {
    setEditingService(svc);
    setEditName(svc.name);
    setEditPrice(String(Number(svc.basePrice)));
    setEditDuration(String(svc.baseDurationMinutes));
    setEditDescription(svc.shortDescription ?? '');
    setEditStatus(svc.status);
    setShowCreate(false);
    setError(null);
    setMessage(null);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const priceNum = Number(basePrice);
    const durNum = Number(durationMinutes);
    if (!categoryId || !name.trim() || !Number.isFinite(priceNum) || priceNum < 0 || durNum < 15) {
      setError('Vui lòng nhập đầy đủ danh mục, tên dịch vụ, giá (>=0) và thời lượng (>=15 phút).');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.createService({
        categoryId,
        name: name.trim(),
        basePrice: priceNum,
        baseDurationMinutes: durNum,
        unitLabel: unitLabel.trim() || 'gói',
        ...(shortDescription.trim() ? { shortDescription: shortDescription.trim() } : {}),
      });
      setMessage('Đã tạo dịch vụ mới thành công.');
      setName('');
      setBasePrice('');
      setShortDescription('');
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo dịch vụ.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    if (!editingService || submitting) return;
    const priceNum = Number(editPrice);
    const durNum = Number(editDuration);
    if (!editName.trim() || !Number.isFinite(priceNum) || priceNum < 0 || durNum < 15) {
      setError('Vui lòng nhập tên dịch vụ, giá (>=0) và thời lượng (>=15 phút) hợp lệ.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.updateService(editingService.id, {
        name: editName.trim(),
        basePrice: priceNum,
        baseDurationMinutes: durNum,
        status: editStatus,
        shortDescription: editDescription.trim() ? editDescription.trim() : null,
      });
      setMessage(`Đã cập nhật dịch vụ "${editName.trim()}".`);
      setEditingService(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật dịch vụ.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(
    svc: CatalogServiceDto,
    status: 'ACTIVE' | 'HIDDEN' | 'INACTIVE',
  ) {
    setError(null);
    setMessage(null);
    try {
      await adminService.updateService(svc.id, { status });
      setMessage(`Đã cập nhật trạng thái "${svc.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái dịch vụ.');
    }
  }

  async function handleDelete(svc: CatalogServiceDto) {
    if (!window.confirm(`Xác nhận xóa mềm dịch vụ "${svc.name}"?`)) return;
    setError(null);
    setMessage(null);
    try {
      await adminService.deleteService(svc.id);
      setMessage(`Đã xóa mềm dịch vụ "${svc.name}".`);
      if (editingService?.id === svc.id) setEditingService(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa dịch vụ.');
    }
  }

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.categoryName ?? '').toLowerCase().includes(q),
    );
  }, [services, search]);

  return (
    <AdminShell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý dịch vụ vệ sinh</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Thêm mới, chỉnh sửa giá và trạng thái hiển thị của các gói dịch vụ.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ minWidth: '220px' }}>
            <UiSearchInput
              value={search}
              onChange={setSearch}
              onClear={() => setSearch('')}
              placeholder="Tìm tên dịch vụ..."
              aria-label="Tìm dịch vụ"
            />
          </div>
          <button
            type="button"
            className="ch-btn ch-btn-primary"
            onClick={() => {
              setShowCreate((v) => !v);
              setEditingService(null);
            }}
          >
            {showCreate ? 'Đóng form' : '+ Thêm dịch vụ'}
          </button>
        </div>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {showCreate && (
        <section className="ch-card" style={{ marginBottom: '16px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '16px' }}>Thêm dịch vụ mới</h2>
          <form onSubmit={(e) => void handleCreate(e)} style={{ display: 'grid', gap: '10px' }}>
            <div className="ch-form-grid" style={{ display: 'grid', gap: '10px' }}>
              <select
                className="ch-select"
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                required
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                className="ch-input"
                placeholder="Tên dịch vụ"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                className="ch-input"
                type="number"
                min="0"
                placeholder="Giá cơ bản (VNĐ)"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                required
              />
              <input
                className="ch-input"
                type="number"
                min="15"
                placeholder="Thời lượng (phút)"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
              />
              <input
                className="ch-input"
                placeholder="Đơn vị (vd: gói, giờ)"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
              />
              <input
                className="ch-input"
                placeholder="Mô tả ngắn"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Tạo dịch vụ'}
              </button>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                onClick={() => setShowCreate(false)}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}

      {editingService && (
        <section
          className="ch-card"
          style={{
            marginBottom: '16px',
            background: '#f5f9fd',
            borderColor: '#bae0ff',
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: '16px' }}>
            Chỉnh sửa dịch vụ: {editingService.name}
          </h2>
          <form onSubmit={(e) => void handleUpdate(e)} style={{ display: 'grid', gap: '10px' }}>
            <div className="ch-form-grid" style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Tên dịch vụ
                </label>
                <input
                  className="ch-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Giá cơ bản (VNĐ)
                </label>
                <input
                  className="ch-input"
                  type="number"
                  min="0"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Thời lượng (phút)
                </label>
                <input
                  className="ch-input"
                  type="number"
                  min="15"
                  value={editDuration}
                  onChange={(e) => setEditDuration(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Trạng thái
                </label>
                <select
                  className="ch-select"
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as 'ACTIVE' | 'HIDDEN' | 'INACTIVE')
                  }
                >
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="HIDDEN">Ẩn</option>
                  <option value="INACTIVE">Ngừng hoạt động</option>
                </select>
              </div>
            </div>
            <div>
              <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                Mô tả ngắn
              </label>
              <input
                className="ch-input"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Mô tả ngắn gọn về dịch vụ"
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                onClick={() => setEditingService(null)}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải dịch vụ..." />
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có dịch vụ phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Tên dịch vụ</th>
                <th>Danh mục</th>
                <th>Giá cơ bản</th>
                <th>Thời lượng</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.map((svc) => (
                <tr key={svc.id}>
                  <td>
                    <strong>{svc.name}</strong>
                  </td>
                  <td>{svc.categoryName ?? `#${svc.categoryId}`}</td>
                  <td>{Number(svc.basePrice).toLocaleString('vi-VN')} đ</td>
                  <td>{svc.baseDurationMinutes} phút</td>
                  <td>
                    <StatusBadge status={svc.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        onClick={() => openEdit(svc)}
                      >
                        Chỉnh sửa
                      </button>
                      <select
                        className="ch-select"
                        style={{ maxWidth: '140px' }}
                        value={svc.status}
                        aria-label={`Đổi trạng thái ${svc.name}`}
                        onChange={(e) =>
                          void handleStatusChange(
                            svc,
                            e.target.value as 'ACTIVE' | 'HIDDEN' | 'INACTIVE',
                          )
                        }
                      >
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="HIDDEN">Ẩn</option>
                        <option value="INACTIVE">Ngừng hoạt động</option>
                      </select>
                      <button
                        type="button"
                        className="ch-btn ch-btn-danger"
                        onClick={() => void handleDelete(svc)}
                      >
                        Xóa
                      </button>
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
