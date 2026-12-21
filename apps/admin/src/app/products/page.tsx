'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ProductCategoryDto, ProductDto, ProductVariantDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { IconPlus } from '@/components/admin-icons';
import { AdminShell } from '@/components/admin-shell';
import {
  buildVariantCombinations,
  generateUniqueProductCode,
  type AttributeDraft,
  type VariantCombination,
} from '@/lib/product-code';
import { adminService } from '@/services/admin.service';

const QUICK_ATTRIBUTE_PRESETS = [
  'Dung tích',
  'Kích thước',
  'Màu sắc',
  'Quy cách đóng gói',
] as const;

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create Product form
  const [showCreate, setShowCreate] = useState(false);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [brand, setBrand] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [unitLabel, setUnitLabel] = useState('chai');
  const [initialStock, setInitialStock] = useState('10');
  const [hasVariants, setHasVariants] = useState(false);
  const [autoCode, setAutoCode] = useState('');

  // Variant builder for Create
  const [attrDrafts, setAttrDrafts] = useState<AttributeDraft[]>([
    { name: 'Dung tích', valuesText: '' },
  ]);
  const [combinations, setCombinations] = useState<VariantCombination[]>([]);

  // Edit Product form
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE' | 'ARCHIVED'>('ACTIVE');

  // Manage Variants & Codes panel
  const [variantProduct, setVariantProduct] = useState<ProductDto | null>(null);
  const [varName, setVarName] = useState('');
  const [varCode, setVarCode] = useState('');
  const [varPrice, setVarPrice] = useState('');
  const [varStock, setVarStock] = useState('10');

  const existingCodes = useMemo(() => {
    const codes = new Set<string>();
    for (const p of products) {
      codes.add(p.sku.toUpperCase());
      for (const v of p.variants ?? []) {
        codes.add(v.sku.toUpperCase());
      }
    }
    return codes;
  }, [products]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catList] = await Promise.all([
        adminService.listProducts(1, 50),
        adminService.listProductCategories(),
      ]);
      setProducts(prodRes.items);
      setCategories(catList);
      if (catList.length > 0 && categoryId === 0) {
        setCategoryId(catList[0].id);
      }
      if (variantProduct) {
        const refreshed = prodRes.items.find((p) => p.id === variantProduct.id) ?? null;
        setVariantProduct(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [categoryId, variantProduct]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Auto-generate base code when creating
  useEffect(() => {
    if (!showCreate) return;
    setAutoCode(generateUniqueProductCode(name || 'SP', existingCodes));
  }, [showCreate, name, existingCodes]);

  // Auto-generate variant combinations when attributes change
  useEffect(() => {
    if (!showCreate || !hasVariants) {
      setCombinations([]);
      return;
    }
    const next = buildVariantCombinations(
      name || 'SP',
      basePrice || '0',
      initialStock || '0',
      attrDrafts,
      [...existingCodes, autoCode],
    );
    setCombinations(next);
  }, [showCreate, hasVariants, name, basePrice, initialStock, attrDrafts, existingCodes, autoCode]);

  function openEdit(product: ProductDto) {
    setEditingProduct(product);
    setEditName(product.name);
    setEditPrice(String(Number(product.basePrice)));
    setEditBrand(product.brand ?? '');
    setEditDescription(product.shortDescription ?? '');
    setEditStatus(product.status);
    setShowCreate(false);
    setVariantProduct(null);
    setError(null);
    setMessage(null);
  }

  function openVariantsPanel(product: ProductDto) {
    setVariantProduct(product);
    setVarName('');
    setVarPrice(String(Number(product.basePrice)));
    setVarStock('10');
    setVarCode(generateUniqueProductCode(product.name, existingCodes));
    setEditingProduct(null);
    setShowCreate(false);
    setError(null);
    setMessage(null);
  }

  function addPresetAttribute(presetName: string) {
    if (attrDrafts.some((a) => a.name.toLowerCase() === presetName.toLowerCase())) return;
    setAttrDrafts((prev) => [...prev, { name: presetName, valuesText: '' }]);
  }

  async function handleSelectImageFile(file: File | null) {
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const uploadedUrl = await adminService.uploadImage(file);
      setImageUrl(uploadedUrl);
      setMessage('Đã tải ảnh sản phẩm từ máy tính lên.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const priceNum = Number(basePrice);
    const rootCode = autoCode.trim().toUpperCase();
    const initQty = Number(initialStock);

    if (!categoryId || !name.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setError('Vui lòng nhập đầy đủ danh mục, tên sản phẩm và giá bán hợp lệ.');
      return;
    }
    if (!rootCode || existingCodes.has(rootCode)) {
      setError(`Mã hàng "${rootCode}" không hợp lệ hoặc đã tồn tại.`);
      return;
    }

    if (hasVariants && combinations.length === 0) {
      setError(
        'Vui lòng nhập ít nhất một thuộc tính và giá trị phân loại (cách nhau bằng dấu phẩy).',
      );
      return;
    }

    const comboCodes = new Set<string>([rootCode]);
    for (const c of combinations) {
      const code = c.code.trim().toUpperCase();
      if (!code || existingCodes.has(code) || comboCodes.has(code)) {
        setError(`Mã hàng phân loại "${code}" bị trùng hoặc không hợp lệ.`);
        return;
      }
      comboCodes.add(code);
      if (!Number.isFinite(Number(c.price)) || Number(c.price) < 0) {
        setError(`Giá bán của phân loại "${c.variantName}" không hợp lệ.`);
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const created = await adminService.createProduct({
        categoryId,
        sku: rootCode,
        name: name.trim(),
        basePrice: priceNum,
        unitLabel: unitLabel.trim() || 'cái',
        ...(brand.trim() ? { brand: brand.trim() } : {}),
        ...(shortDescription.trim() ? { shortDescription: shortDescription.trim() } : {}),
        ...(imageUrl.trim() ? { images: [{ imageUrl: imageUrl.trim(), isPrimary: true }] } : {}),
      });

      if (!hasVariants) {
        if (Number.isInteger(initQty) && initQty > 0) {
          await adminService.stockIn({
            sku: created.sku,
            quantity: initQty,
            productId: created.id,
            note: 'Nhập tồn kho ban đầu khi tạo sản phẩm',
          });
        }
        setMessage(`Đã tạo sản phẩm "${created.name}" với mã hàng ${created.sku}.`);
      } else {
        for (let idx = 0; idx < combinations.length; idx += 1) {
          const c = combinations[idx];
          const v = await adminService.createVariant(created.id, {
            sku: c.code.trim().toUpperCase(),
            variantName: c.variantName.trim(),
            price: Number(c.price),
            isDefault: idx === 0,
            attributes: c.attributes,
          });
          const vQty = Number(c.initialStock);
          if (Number.isInteger(vQty) && vQty > 0) {
            await adminService.stockIn({
              sku: v.sku,
              quantity: vQty,
              productId: created.id,
              variantId: v.id,
              note: `Nhập tồn ban đầu cho phân loại ${c.variantName}`,
            });
          }
        }
        setMessage(
          `Đã tạo sản phẩm "${created.name}" kèm ${combinations.length} phân loại và mã hàng.`,
        );
      }

      setName('');
      setImageUrl('');
      setBrand('');
      setShortDescription('');
      setBasePrice('');
      setInitialStock('10');
      setHasVariants(false);
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo sản phẩm.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateProduct(e: FormEvent) {
    e.preventDefault();
    if (!editingProduct || submitting) return;
    const priceNum = Number(editPrice);
    if (!editName.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setError('Vui lòng nhập tên sản phẩm và giá bán (>=0) hợp lệ.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.updateProduct(editingProduct.id, {
        name: editName.trim(),
        basePrice: priceNum,
        status: editStatus,
        brand: editBrand.trim() ? editBrand.trim() : null,
        shortDescription: editDescription.trim() ? editDescription.trim() : null,
      });
      setMessage(`Đã cập nhật sản phẩm "${editName.trim()}".`);
      setEditingProduct(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật sản phẩm.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(
    product: ProductDto,
    status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED',
  ) {
    setError(null);
    setMessage(null);
    try {
      await adminService.updateProduct(product.id, { status });
      setMessage(`Đã cập nhật trạng thái "${product.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái sản phẩm.');
    }
  }

  async function handleDeleteProduct(product: ProductDto) {
    if (!window.confirm(`Xác nhận xóa mềm sản phẩm "${product.name}"?`)) return;
    setError(null);
    setMessage(null);
    try {
      await adminService.deleteProduct(product.id);
      setMessage(`Đã xóa mềm sản phẩm "${product.name}".`);
      if (editingProduct?.id === product.id) setEditingProduct(null);
      if (variantProduct?.id === product.id) setVariantProduct(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa sản phẩm.');
    }
  }

  async function handleCreateSingleVariant(e: FormEvent) {
    e.preventDefault();
    if (!variantProduct || submitting) return;
    const code = varCode.trim().toUpperCase();
    const priceNum = Number(varPrice);
    const qtyNum = Number(varStock);
    if (!code || existingCodes.has(code)) {
      setError(`Mã hàng "${code}" không hợp lệ hoặc đã tồn tại.`);
      return;
    }
    if (!varName.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setError('Vui lòng nhập tên phân loại và giá bán hợp lệ.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const createdVar = await adminService.createVariant(variantProduct.id, {
        sku: code,
        variantName: varName.trim(),
        price: priceNum,
      });
      if (Number.isInteger(qtyNum) && qtyNum > 0) {
        await adminService.stockIn({
          sku: createdVar.sku,
          quantity: qtyNum,
          productId: variantProduct.id,
          variantId: createdVar.id,
          note: `Nhập tồn ban đầu cho phân loại ${varName.trim()}`,
        });
      }
      setMessage(`Đã thêm phân loại "${varName.trim()}" với mã hàng ${code}.`);
      setVarName('');
      setVarCode(generateUniqueProductCode(variantProduct.name, [...existingCodes, code]));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm phân loại.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleVariantStatus(v: ProductVariantDto) {
    setError(null);
    setMessage(null);
    const nextStatus = v.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await adminService.updateVariant(v.id, { status: nextStatus });
      setMessage(
        nextStatus === 'INACTIVE'
          ? `Đã ngừng kinh doanh mã hàng ${v.sku}.`
          : `Đã kích hoạt lại mã hàng ${v.sku}.`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái mã hàng.');
    }
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q),
    );
  }, [products, search]);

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
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý sản phẩm</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Tạo sản phẩm, phân loại tự động sinh mã hàng và khởi tạo tồn kho.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ minWidth: '220px' }}>
            <UiSearchInput
              value={search}
              onChange={setSearch}
              onClear={() => setSearch('')}
              placeholder="Tìm tên, mã hàng..."
              aria-label="Tìm sản phẩm"
            />
          </div>
          <button
            type="button"
            className="ch-btn ch-btn-primary"
            style={{ gap: '6px' }}
            onClick={() => {
              setShowCreate((v) => !v);
              setEditingProduct(null);
              setVariantProduct(null);
            }}
          >
            <IconPlus size={16} />
            <span>{showCreate ? 'Đóng form' : 'Thêm sản phẩm'}</span>
          </button>
        </div>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {showCreate && (
        <section className="ch-card" style={{ marginBottom: '16px' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: '16px' }}>Thêm sản phẩm mới</h2>
          <form
            onSubmit={(e) => void handleCreateProduct(e)}
            style={{ display: 'grid', gap: '14px' }}
          >
            <div className="ch-form-grid" style={{ display: 'grid', gap: '12px' }}>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Tên sản phẩm *
                </label>
                <input
                  className="ch-input"
                  placeholder="Ví dụ: Nước lau sàn sinh học Hương Quế"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Danh mục *
                </label>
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
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Thương hiệu
                </label>
                <input
                  className="ch-input"
                  placeholder="Ví dụ: CleanHome Care"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Hình ảnh sản phẩm
                </label>
                <div
                  style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <label
                    className="ch-btn ch-btn-secondary"
                    style={{ cursor: uploadingImage ? 'wait' : 'pointer' }}
                  >
                    <span>{uploadingImage ? 'Đang tải ảnh...' : 'Chọn ảnh từ máy tính'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      disabled={uploadingImage}
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        void handleSelectImageFile(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Xem trước ảnh sản phẩm"
                      style={{
                        width: '40px',
                        height: '40px',
                        objectFit: 'cover',
                        borderRadius: '8px',
                        border: '1px solid var(--ch-border)',
                      }}
                    />
                  ) : null}
                  <input
                    className="ch-input"
                    style={{ flex: '1 1 160px' }}
                    placeholder="Hoặc dán đường dẫn ảnh..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Giá bán mặc định (VNĐ) *
                </label>
                <input
                  className="ch-input"
                  type="number"
                  min="0"
                  placeholder="89000"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Đơn vị tính
                </label>
                <input
                  className="ch-input"
                  placeholder="chai, hộp, bộ..."
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                Mô tả ngắn
              </label>
              <input
                className="ch-input"
                placeholder="Mô tả ngắn gọn công dụng sản phẩm"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
              />
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: '#f8fafc',
                border: '1px solid var(--ch-border)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="radio"
                    name="variantMode"
                    checked={!hasVariants}
                    onChange={() => setHasVariants(false)}
                  />
                  <strong>Sản phẩm không có phân loại</strong>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="radio"
                    name="variantMode"
                    checked={hasVariants}
                    onChange={() => setHasVariants(true)}
                  />
                  <strong>Sản phẩm có phân loại</strong>
                </label>
              </div>

              {!hasVariants ? (
                <div className="ch-form-grid" style={{ display: 'grid', gap: '10px' }}>
                  <div>
                    <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                      Mã hàng (tự động sinh, có thể sửa)
                    </label>
                    <input
                      className="ch-input"
                      value={autoCode}
                      onChange={(e) => setAutoCode(e.target.value.toUpperCase())}
                      required
                    />
                  </div>
                  <div>
                    <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                      Số lượng tồn ban đầu
                    </label>
                    <input
                      className="ch-input"
                      type="number"
                      min="0"
                      value={initialStock}
                      onChange={(e) => setInitialStock(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  <div
                    style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <span className="ch-muted">Thêm nhanh thuộc tính:</span>
                    {QUICK_ATTRIBUTE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        onClick={() => addPresetAttribute(preset)}
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>

                  {attrDrafts.map((attr, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        gap: '8px',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <input
                        className="ch-input"
                        style={{ maxWidth: '180px' }}
                        placeholder="Tên thuộc tính"
                        value={attr.name}
                        onChange={(e) =>
                          setAttrDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item,
                            ),
                          )
                        }
                      />
                      <input
                        className="ch-input"
                        style={{ flex: '1 1 240px' }}
                        placeholder="Các giá trị, cách nhau bằng dấu phẩy (vd: 500ml, 1L)"
                        value={attr.valuesText}
                        onChange={(e) =>
                          setAttrDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, valuesText: e.target.value } : item,
                            ),
                          )
                        }
                      />
                      {attrDrafts.length > 1 && (
                        <button
                          type="button"
                          className="ch-btn ch-btn-secondary"
                          onClick={() => setAttrDrafts((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  ))}

                  {combinations.length > 0 && (
                    <div className="ch-table-wrap" style={{ marginTop: '6px' }}>
                      <table className="ch-table">
                        <thead>
                          <tr>
                            <th>Phân loại</th>
                            <th>Mã hàng tự sinh</th>
                            <th>Giá bán (VNĐ)</th>
                            <th>Tồn ban đầu</th>
                          </tr>
                        </thead>
                        <tbody>
                          {combinations.map((c, idx) => (
                            <tr key={c.key}>
                              <td>
                                <strong>{c.variantName}</strong>
                              </td>
                              <td>
                                <input
                                  className="ch-input"
                                  value={c.code}
                                  onChange={(e) =>
                                    setCombinations((prev) =>
                                      prev.map((row, i) =>
                                        i === idx
                                          ? { ...row, code: e.target.value.toUpperCase() }
                                          : row,
                                      ),
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  className="ch-input"
                                  type="number"
                                  min="0"
                                  value={c.price}
                                  onChange={(e) =>
                                    setCombinations((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, price: e.target.value } : row,
                                      ),
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  className="ch-input"
                                  type="number"
                                  min="0"
                                  value={c.initialStock}
                                  onChange={(e) =>
                                    setCombinations((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, initialStock: e.target.value } : row,
                                      ),
                                    )
                                  }
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Tạo sản phẩm'}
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

      {editingProduct && (
        <section
          className="ch-card"
          style={{ marginBottom: '16px', background: '#f5f9fd', borderColor: '#bae0ff' }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: '16px' }}>
            Chỉnh sửa sản phẩm: {editingProduct.name}
          </h2>
          <form
            onSubmit={(e) => void handleUpdateProduct(e)}
            style={{ display: 'grid', gap: '10px' }}
          >
            <div className="ch-form-grid" style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label className="ch-muted" style={{ display: 'block', marginBottom: '4px' }}>
                  Tên sản phẩm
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
                  Giá bán (VNĐ)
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
                  Thương hiệu
                </label>
                <input
                  className="ch-input"
                  value={editBrand}
                  onChange={(e) => setEditBrand(e.target.value)}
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
                    setEditStatus(e.target.value as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED')
                  }
                >
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="INACTIVE">Ngừng hoạt động</option>
                  <option value="ARCHIVED">Lưu trữ</option>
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
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                onClick={() => setEditingProduct(null)}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}

      {variantProduct && (
        <section
          className="ch-card"
          style={{ marginBottom: '16px', background: '#f5f9fd', borderColor: '#bae0ff' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '16px' }}>
              Phân loại &amp; Mã hàng: {variantProduct.name}
            </h2>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setVariantProduct(null)}
            >
              Đóng
            </button>
          </div>

          <form
            onSubmit={(e) => void handleCreateSingleVariant(e)}
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              alignItems: 'center',
              marginBottom: '14px',
            }}
          >
            <input
              className="ch-input"
              style={{ maxWidth: '180px' }}
              placeholder="Tên phân loại (vd: Chai 1L)"
              value={varName}
              onChange={(e) => setVarName(e.target.value)}
              required
            />
            <input
              className="ch-input"
              style={{ maxWidth: '190px' }}
              placeholder="Mã hàng tự sinh"
              value={varCode}
              onChange={(e) => setVarCode(e.target.value.toUpperCase())}
              required
            />
            <input
              className="ch-input"
              style={{ maxWidth: '140px' }}
              type="number"
              min="0"
              placeholder="Giá bán"
              value={varPrice}
              onChange={(e) => setVarPrice(e.target.value)}
              required
            />
            <input
              className="ch-input"
              style={{ maxWidth: '120px' }}
              type="number"
              min="0"
              placeholder="Tồn ban đầu"
              value={varStock}
              onChange={(e) => setVarStock(e.target.value)}
            />
            <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Thêm phân loại'}
            </button>
          </form>

          {(variantProduct.variants ?? []).length === 0 ? (
            <p className="ch-muted" style={{ margin: 0 }}>
              Sản phẩm này hiện chưa có phân loại riêng (đang dùng mã hàng gốc {variantProduct.sku}
              ).
            </p>
          ) : (
            <div className="ch-table-wrap">
              <table className="ch-table">
                <thead>
                  <tr>
                    <th>Tên phân loại</th>
                    <th>Mã hàng</th>
                    <th>Giá bán</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {(variantProduct.variants ?? []).map((v) => (
                    <tr key={v.id}>
                      <td>
                        <strong>{v.variantName}</strong>
                      </td>
                      <td>
                        <code>{v.sku}</code>
                      </td>
                      <td>{Number(v.price).toLocaleString('vi-VN')} đ</td>
                      <td>
                        <StatusBadge status={v.status} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ch-btn ch-btn-secondary"
                          onClick={() => void handleToggleVariantStatus(v)}
                        >
                          {v.status === 'ACTIVE' ? 'Ngừng kinh doanh' : 'Kích hoạt lại'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải sản phẩm..." />
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có sản phẩm phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Mã hàng gốc</th>
                <th>Giá bán</th>
                <th>Phân loại</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.brand && <div className="ch-muted">{p.brand}</div>}
                  </td>
                  <td>
                    <code>{p.sku}</code>
                  </td>
                  <td>{Number(p.basePrice).toLocaleString('vi-VN')} đ</td>
                  <td>
                    {(p.variants?.length ?? 0) > 0 ? `${p.variants?.length} phân loại` : 'Đơn giản'}
                  </td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        onClick={() => openEdit(p)}
                      >
                        Chỉnh sửa
                      </button>
                      <button
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        onClick={() => openVariantsPanel(p)}
                      >
                        Phân loại &amp; Mã hàng
                      </button>
                      <select
                        className="ch-select"
                        style={{ maxWidth: '140px' }}
                        value={p.status}
                        aria-label={`Đổi trạng thái ${p.name}`}
                        onChange={(e) =>
                          void handleStatusChange(
                            p,
                            e.target.value as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED',
                          )
                        }
                      >
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="INACTIVE">Ngừng hoạt động</option>
                        <option value="ARCHIVED">Lưu trữ</option>
                      </select>
                      <button
                        type="button"
                        className="ch-btn ch-btn-danger"
                        onClick={() => void handleDeleteProduct(p)}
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
