'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { UserAddressDto } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import {
  EmptyState,
  ErrorState,
  FormInput,
  Loading,
  Modal,
  PageContainer,
  PrimaryButton,
  SectionHeading,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { userService } from '@/services/user.service';

interface AddressFormState {
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
  note: string;
  isDefault: boolean;
}

const EMPTY_FORM: AddressFormState = {
  recipientName: '',
  phone: '',
  province: '',
  district: '',
  ward: '',
  streetAddress: '',
  note: '',
  isDefault: false,
};

function AddressesContent() {
  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await userService.listMyAddresses();
      setAddresses(list);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError ? err.message : 'Không thể tải danh sách địa chỉ.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setActionError(null);
    setModalOpen(true);
  };

  const openEditModal = (addr: UserAddressDto) => {
    setEditingId(addr.id);
    setForm({
      recipientName: addr.recipientName,
      phone: addr.phone,
      province: addr.province,
      district: addr.district,
      ward: addr.ward,
      streetAddress: addr.streetAddress,
      note: addr.note ?? '',
      isDefault: addr.isDefault,
    });
    setActionError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const payload = {
        recipientName: form.recipientName.trim(),
        phone: form.phone.trim(),
        province: form.province.trim(),
        district: form.district.trim(),
        ward: form.ward.trim(),
        streetAddress: form.streetAddress.trim(),
        note: form.note.trim() ? form.note.trim() : null,
        isDefault: form.isDefault,
      };
      if (editingId === null) {
        await userService.createMyAddress(payload);
      } else {
        await userService.updateMyAddress(editingId, payload);
      }
      setModalOpen(false);
      await loadAddresses();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Không thể lưu địa chỉ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (id: number) => {
    setActionError(null);
    try {
      await userService.setDefaultAddress(id);
      await loadAddresses();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Không thể đặt mặc định.');
    }
  };

  const handleDelete = async (id: number) => {
    setActionError(null);
    try {
      await userService.deleteMyAddress(id);
      await loadAddresses();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Không thể xóa địa chỉ.');
    }
  };

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Sổ địa chỉ"
        subtitle="Quản lý địa chỉ thực hiện dịch vụ vệ sinh và giao nhận sản phẩm."
        action={
          <div className="ch-btn-group">
            <Link href="/profile" className="ch-btn ch-btn-secondary">
              Về hồ sơ
            </Link>
            <PrimaryButton type="button" onClick={openCreateModal}>
              + Thêm địa chỉ
            </PrimaryButton>
          </div>
        }
      />

      {actionError ? (
        <div className="ch-alert ch-alert-error" role="alert">
          {actionError}
        </div>
      ) : null}

      {loading ? (
        <Loading label="Đang tải danh sách địa chỉ..." />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => void loadAddresses()} />
      ) : addresses.length === 0 ? (
        <EmptyState
          title="Chưa có địa chỉ nào"
          description="Thêm địa chỉ để đặt lịch vệ sinh và nhận hàng nhanh chóng."
          action={
            <PrimaryButton type="button" onClick={openCreateModal}>
              Thêm địa chỉ đầu tiên
            </PrimaryButton>
          }
        />
      ) : (
        <div className="ch-address-grid">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`ch-card ch-address-card ${addr.isDefault ? 'ch-address-default' : ''}`}
            >
              <div className="ch-address-header">
                <strong>{addr.recipientName}</strong>
                {addr.isDefault ? <span className="ch-badge ch-badge-blue">Mặc định</span> : null}
              </div>
              <p className="ch-address-line">{addr.phone}</p>
              <p className="ch-address-line">{addr.fullAddress}</p>
              {addr.note ? <p className="ch-address-note">Ghi chú: {addr.note}</p> : null}

              <div className="ch-address-actions">
                <PrimaryButton
                  type="button"
                  variant="secondary"
                  onClick={() => openEditModal(addr)}
                >
                  Sửa
                </PrimaryButton>
                {!addr.isDefault ? (
                  <PrimaryButton
                    type="button"
                    variant="secondary"
                    onClick={() => void handleSetDefault(addr.id)}
                  >
                    Đặt mặc định
                  </PrimaryButton>
                ) : null}
                <PrimaryButton
                  type="button"
                  variant="danger"
                  onClick={() => void handleDelete(addr.id)}
                >
                  Xóa
                </PrimaryButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingId === null ? 'Thêm địa chỉ mới' : 'Cập nhật địa chỉ'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)}>
          <FormInput
            label="Người nhận"
            value={form.recipientName}
            onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
            required
          />
          <FormInput
            label="Số điện thoại"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            required
          />
          <FormInput
            label="Tỉnh / Thành phố"
            value={form.province}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
            required
          />
          <FormInput
            label="Quận / Huyện"
            value={form.district}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
            required
          />
          <FormInput
            label="Phường / Xã"
            value={form.ward}
            onChange={(e) => setForm({ ...form, ward: e.target.value })}
            required
          />
          <FormInput
            label="Địa chỉ chi tiết"
            value={form.streetAddress}
            onChange={(e) => setForm({ ...form, streetAddress: e.target.value })}
            required
          />
          <FormInput
            label="Ghi chú"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />
          <label className="ch-checkbox-row">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            <span>Đặt làm địa chỉ mặc định</span>
          </label>

          <PrimaryButton type="submit" fullWidth disabled={submitting}>
            {submitting ? 'Đang lưu...' : 'Lưu địa chỉ'}
          </PrimaryButton>
        </form>
      </Modal>
    </PageContainer>
  );
}

export default function AddressesPage() {
  return (
    <ProtectedRoute>
      <AddressesContent />
    </ProtectedRoute>
  );
}
