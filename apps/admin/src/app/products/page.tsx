'use client';

import { useEffect, useState } from 'react';
import type { ProductDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await adminService.listProducts(1, 50);
        if (!active) return;
        setProducts(res.items);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Sản phẩm</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {loading ? (
        <div className="ch-admin-loading">Đang tải sản phẩm...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã SP</th>
                <th>Tên sản phẩm</th>
                <th>Giá bán</th>
                <th>Biến thể</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.slug}</strong>
                  </td>
                  <td>{p.name}</td>
                  <td>{Number(p.basePrice).toLocaleString('vi-VN')} đ</td>
                  <td>{p.variants?.length ?? 0} SKU</td>
                  <td>
                    <span className="ch-badge">{p.status}</span>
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
