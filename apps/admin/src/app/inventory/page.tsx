'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ProductCategoryDto, ProductDto } from '@cleanhome/contracts';
import { ChTooltip, StatusBadge, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService, type InventoryItemDto } from '@/services/admin.service';

const TX_TYPE_VI: Record<string, string> = {
  INBOUND: 'Nhập kho',
  OUTBOUND: 'Xuất kho',
  ADJUSTMENT_IN: 'Điều chỉnh tăng',
  ADJUSTMENT_OUT: 'Điều chỉnh giảm',
  RESERVE: 'Giữ chỗ đơn hàng',
  RELEASE: 'Hoàn kho / Hủy giữ chỗ',
  CONSUME_RESERVATION: 'Xuất bán thành công',
};

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [lowStockCount, setLowStockCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'IN' | 'OUT' | 'ADJUST' | 'MIN'>('IN');
  const [qtyInput, setQtyInput] = useState('1');
  const [noteInput, setNoteInput] = useState('');
  const [historyCode, setHistoryCode] = useState<string | null>(null);
  const [historyRows, setHistoryRows] = useState<Array<Record<string, unknown>>>([]);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inventory, lowStock, productList, categoryList] = await Promise.all([
        adminService.listInventory(1, 100),
        adminService.listLowStock().catch(() => []),
        adminService.listProducts(1, 100),
        adminService.listProductCategories({ includeInactive: true }),
      ]);
      setItems(inventory.items);
      setLowStockCount(lowStock.length);
      setProducts(productList.items);
      setCategories(categoryList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tồn kho.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => void loadInventory(), [loadInventory]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const product = productById.get(item.productId);
      const out = item.availableQuantity <= 0;
      const low = !out && item.availableQuantity <= item.minimumStockLevel;
      const status = out ? 'out' : low ? 'low' : 'available';
      return (
        (categoryFilter === 'all' || String(product?.categoryId) === categoryFilter) &&
        (statusFilter === 'all' || statusFilter === status) &&
        (!query ||
          [item.sku, product?.name ?? '', product?.brand ?? ''].some((value) =>
            value.toLowerCase().includes(query),
          ))
      );
    });
  }, [items, productById, search, categoryFilter, statusFilter]);

  const activeItem = activeCode ? items.find((item) => item.sku === activeCode) : undefined;
  const activeProduct = activeItem ? productById.get(activeItem.productId) : undefined;
  const activeVariant = activeProduct?.variants?.find(
    (variant) => variant.id === activeItem?.variantId,
  );

  async function handleStockSubmit(event: FormEvent) {
    event.preventDefault();
    if (!activeItem || submitting) return;
    const quantity = Number(qtyInput);
    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      ((actionType === 'IN' || actionType === 'OUT') && quantity <= 0)
    ) {
      setError('Số lượng không hợp lệ.');
      return;
    }
    if (
      actionType === 'ADJUST' &&
      !window.confirm(`Xác nhận tồn thực tế của ${activeItem.sku} là ${quantity}?`)
    )
      return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      if (actionType === 'IN')
        await adminService.stockIn({
          sku: activeItem.sku,
          productId: activeItem.productId,
          variantId: activeItem.variantId,
          quantity,
          note: noteInput.trim() || 'Nhập thêm hàng từ Quản trị',
        });
      else if (actionType === 'OUT')
        await adminService.stockOut({
          sku: activeItem.sku,
          quantity,
          note: noteInput.trim() || 'Xuất kho từ Quản trị',
        });
      else if (actionType === 'ADJUST')
        await adminService.adjustInventory({
          sku: activeItem.sku,
          countedOnHandQty: quantity,
          reasonCode: 'CORRECTION',
          reasonNote: noteInput.trim() || 'Kiểm kê điều chỉnh từ Quản trị',
        });
      else await adminService.updateMinimumStock(activeItem.sku, quantity);
      setMessage('Đã cập nhật tồn kho.');
      setActiveCode(null);
      setNoteInput('');
      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật tồn kho.');
    } finally {
      setSubmitting(false);
    }
  }

  async function viewHistory(sku: string) {
    setHistoryCode(sku);
    setError(null);
    try {
      setHistoryRows(await adminService.getStockHistory(sku));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch sử kho.');
    }
  }

  return (
    <AdminShell>
      <div className="ch-page-heading">
        <div>
          <h1>Quản lý kho hàng</h1>
          <p className="ch-muted">
            Theo dõi sản phẩm, phân loại, mã hàng, tồn kho và lịch sử giao dịch.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <UiSearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            placeholder="Tìm tên sản phẩm hoặc mã hàng..."
            aria-label="Tìm tồn kho"
          />
          <select
            className="ch-input"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Lọc theo danh mục"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            className="ch-input"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Lọc theo trạng thái"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="available">Còn hàng</option>
            <option value="low">Sắp hết hàng</option>
            <option value="out">Hết hàng</option>
          </select>
        </div>
      </div>
      {lowStockCount > 0 && (
        <StatusBadge status="PENDING" label={`Cảnh báo sắp hết: ${lowStockCount} mã hàng`} />
      )}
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
      {activeItem && (
        <section
          className="ch-card"
          style={{ margin: '16px 0', background: 'var(--ch-surface-subtle)' }}
        >
          <h2 style={{ margin: '0 0 4px', fontSize: 15 }}>
            {actionType === 'IN'
              ? 'Nhập thêm hàng'
              : actionType === 'OUT'
                ? 'Xuất kho'
                : actionType === 'ADJUST'
                  ? 'Điều chỉnh tồn thực tế'
                  : 'Đặt ngưỡng cảnh báo'}
          </h2>
          <p className="ch-muted" style={{ margin: '0 0 10px' }}>
            <strong>{activeProduct?.name ?? `Sản phẩm #${activeItem.productId}`}</strong>
            {activeVariant ? ` · ${activeVariant.variantName}` : ''} · <code>{activeItem.sku}</code>
          </p>
          <form
            onSubmit={(event) => void handleStockSubmit(event)}
            style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              className="ch-input"
              style={{ maxWidth: 140 }}
              type="number"
              min={actionType === 'ADJUST' || actionType === 'MIN' ? 0 : 1}
              value={qtyInput}
              onChange={(event) => setQtyInput(event.target.value)}
              required
            />
            {actionType !== 'MIN' && (
              <input
                className="ch-input"
                style={{ minWidth: 280 }}
                placeholder="Lý do nhập, xuất hoặc điều chỉnh"
                value={noteInput}
                onChange={(event) => setNoteInput(event.target.value)}
              />
            )}
            <button className="ch-btn ch-btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Xác nhận'}
            </button>
            <button
              className="ch-btn ch-btn-secondary"
              type="button"
              onClick={() => setActiveCode(null)}
            >
              Hủy
            </button>
          </form>
        </section>
      )}
      {historyCode && (
        <section className="ch-card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Lịch sử mã hàng: {historyCode}</h2>
            <button
              className="ch-btn ch-btn-secondary"
              type="button"
              onClick={() => setHistoryCode(null)}
            >
              Đóng
            </button>
          </div>
          <div className="ch-table-wrap">
            <table className="ch-table">
              <thead>
                <tr>
                  <th>Loại giao dịch</th>
                  <th>Số lượng</th>
                  <th>Tồn sau giao dịch</th>
                  <th>Ghi chú</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((row, index) => (
                  <tr key={String(row.id ?? index)}>
                    <td>
                      {TX_TYPE_VI[String(row.movementType ?? '')] ?? String(row.movementType ?? '')}
                    </td>
                    <td>{String(row.quantity ?? '')}</td>
                    <td>{String(row.onHandAfter ?? '')}</td>
                    <td>{String(row.note ?? '—')}</td>
                    <td>
                      {row.createdAt
                        ? new Date(String(row.createdAt)).toLocaleString('vi-VN')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải tồn kho..." />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có dữ liệu tồn kho phù hợp. Hãy thử bộ lọc khác.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Phân loại</th>
                <th>Mã hàng</th>
                <th>Giá bán</th>
                <th>Tồn thực tế</th>
                <th>Đã bán</th>
                <th>
                  <ChTooltip content="Số lượng đang được giữ tạm thời (stock_reservations) cho các đơn chưa hoàn tất">
                    <span>Đang giữ (Reserved) ⓘ</span>
                  </ChTooltip>
                </th>
                <th>Khả dụng</th>
                <th>Ngưỡng</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const product = productById.get(item.productId);
                const variant = product?.variants?.find((entry) => entry.id === item.variantId);
                const out = item.availableQuantity <= 0;
                const low = !out && item.availableQuantity <= item.minimumStockLevel;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{product?.name ?? `Sản phẩm #${item.productId}`}</strong>
                    </td>
                    <td>{variant?.variantName ?? 'Mặc định'}</td>
                    <td>
                      <code>{item.sku}</code>
                    </td>
                    <td className="ch-num">
                      {Number(variant?.price ?? product?.basePrice ?? 0).toLocaleString('vi-VN')} ₫
                    </td>
                    <td className="ch-num">{item.quantityOnHand}</td>
                    <td className="ch-num">{item.quantitySold ?? 0}</td>
                    <td className="ch-num">{item.quantityReserved}</td>
                    <td className="ch-num">
                      <strong>{item.availableQuantity}</strong>
                    </td>
                    <td className="ch-num">{item.minimumStockLevel}</td>
                    <td>
                      {out ? (
                        <StatusBadge status="FAILED" label="Hết hàng" />
                      ) : low ? (
                        <StatusBadge status="PENDING" label="Sắp hết hàng" />
                      ) : (
                        <StatusBadge status="ACTIVE" label="Còn hàng" />
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="ch-btn ch-btn-primary"
                          type="button"
                          onClick={() => {
                            setActiveCode(item.sku);
                            setActionType('IN');
                            setQtyInput('10');
                          }}
                        >
                          Nhập hàng
                        </button>
                        <button
                          className="ch-btn ch-btn-secondary"
                          type="button"
                          onClick={() => {
                            setActiveCode(item.sku);
                            setActionType('ADJUST');
                            setQtyInput(String(item.quantityOnHand));
                          }}
                        >
                          Điều chỉnh
                        </button>
                        <button
                          className="ch-btn ch-btn-secondary"
                          type="button"
                          onClick={() => {
                            setActiveCode(item.sku);
                            setActionType('MIN');
                            setQtyInput(String(item.minimumStockLevel));
                          }}
                        >
                          Ngưỡng
                        </button>
                        <button
                          className="ch-btn ch-btn-secondary"
                          type="button"
                          onClick={() => void viewHistory(item.sku)}
                        >
                          Lịch sử
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
