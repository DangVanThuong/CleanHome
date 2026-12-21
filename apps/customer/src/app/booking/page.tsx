'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { CatalogServiceDto, UserAddressDto } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import {
  EmptyState,
  ErrorState,
  FormInput,
  FormSelect,
  Loading,
  PageContainer,
  PrimaryButton,
  SectionHeading,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';
import { orderService } from '@/services/order.service';
import { userService } from '@/services/user.service';

const TIME_SLOTS = [
  { value: '08:00-10:00', label: '08:00 - 10:00' },
  { value: '10:00-12:00', label: '10:00 - 12:00' },
  { value: '13:30-15:30', label: '13:30 - 15:30' },
  { value: '16:00-18:00', label: '16:00 - 18:00' },
] as const;

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function getTomorrowDate(): string {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

function BookingWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedServiceId = Number(searchParams.get('serviceId') ?? '0');

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [selectedService, setSelectedService] = useState<CatalogServiceDto | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [selectedOptionIds, setSelectedOptionIds] = useState<number[]>([]);
  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [scheduledDate, setScheduledDate] = useState(getTomorrowDate());
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0].value);
  const [customerNote, setCustomerNote] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [svcRes, addrList] = await Promise.all([
        catalogService.listServices({ page: 1, limit: 50 }),
        userService.listMyAddresses(),
      ]);
      const activeSvcs = svcRes.items.filter((s) => s.status === 'ACTIVE');
      setServices(activeSvcs);
      setAddresses(addrList);

      const defaultAddr = addrList.find((a) => a.isDefault) ?? addrList[0];
      if (defaultAddr) setSelectedAddressId(defaultAddr.id);

      const initialSvc =
        activeSvcs.find((s) => s.id === preselectedServiceId) ?? activeSvcs[0] ?? null;
      if (initialSvc) {
        const detail = await catalogService.getServiceById(initialSvc.id);
        setSelectedService(detail);
        const firstPkg = (detail.packages ?? []).find((p) => p.isActive);
        setSelectedPackageId(firstPkg ? firstPkg.id : null);
      }
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Không thể tải dữ liệu đặt lịch.');
    } finally {
      setLoading(false);
    }
  }, [preselectedServiceId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleSelectService = async (serviceId: number) => {
    setSubmitError(null);
    try {
      const detail = await catalogService.getServiceById(serviceId);
      setSelectedService(detail);
      const firstPkg = (detail.packages ?? []).find((p) => p.isActive);
      setSelectedPackageId(firstPkg ? firstPkg.id : null);
      setSelectedOptionIds([]);
    } catch (err) {
      setSubmitError(err instanceof ApiClientError ? err.message : 'Không thể tải dịch vụ.');
    }
  };

  const toggleOption = (optionId: number) => {
    setSelectedOptionIds((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
    );
  };

  const activePackages = useMemo(
    () => (selectedService?.packages ?? []).filter((p) => p.isActive),
    [selectedService],
  );
  const activeOptions = useMemo(
    () => (selectedService?.options ?? []).filter((o) => o.isActive),
    [selectedService],
  );

  const selectedPackage = activePackages.find((p) => p.id === selectedPackageId) ?? null;

  const serviceQuantity = useMemo(
    () => (selectedService ? Math.max(1, Number(selectedService.minQuantity || 1)) : 1),
    [selectedService],
  );

  const estimatedTotal = useMemo(() => {
    if (!selectedService) return 0;
    const base = selectedPackage
      ? Number(selectedPackage.price)
      : Number(selectedService.basePrice);
    const optsSum = activeOptions
      .filter((o) => selectedOptionIds.includes(o.id))
      .reduce((sum, o) => sum + Number(o.price), 0);
    return base * serviceQuantity + optsSum;
  }, [selectedService, selectedPackage, serviceQuantity, activeOptions, selectedOptionIds]);

  const estimatedDuration = useMemo(() => {
    if (!selectedService) return 0;
    const base = selectedPackage
      ? selectedPackage.durationMinutes
      : selectedService.baseDurationMinutes;
    const optsDur = activeOptions
      .filter((o) => selectedOptionIds.includes(o.id))
      .reduce((sum, o) => sum + o.durationMinutes, 0);
    return Math.round(base * serviceQuantity) + optsDur;
  }, [selectedService, selectedPackage, serviceQuantity, activeOptions, selectedOptionIds]);

  const handleConfirmOrder = async () => {
    if (submitting || !selectedService || !selectedAddressId) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const idemKey = `svc-book-${crypto.randomUUID()}`;
      const order = await orderService.createServiceOrder(
        {
          serviceId: selectedService.id,
          packageId: selectedPackageId,
          optionIds: selectedOptionIds,
          addressId: selectedAddressId,
          quantity: serviceQuantity,
          scheduledDate,
          timeSlot,
          customerNote: customerNote.trim() ? customerNote.trim() : null,
        },
        idemKey,
      );
      router.replace(`/orders/services?highlight=${order.id}`);
    } catch (err) {
      setSubmitError(err instanceof ApiClientError ? err.message : 'Không thể tạo đơn đặt lịch.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer className="ch-page-pad">
        <Loading label="Đang chuẩn bị quy trình đặt lịch..." />
      </PageContainer>
    );
  }

  if (loadError) {
    return (
      <PageContainer className="ch-page-pad">
        <ErrorState message={loadError} onRetry={() => void loadInitial()} />
      </PageContainer>
    );
  }

  if (services.length === 0) {
    return (
      <PageContainer className="ch-page-pad">
        <EmptyState title="Hiện chưa có dịch vụ khả dụng" />
      </PageContainer>
    );
  }

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Đặt lịch dịch vụ"
        subtitle="Hoàn tất thông tin bên trái và kiểm tra tóm tắt chi phí bên phải."
      />

      <div className="ch-stepper" aria-label="Tiến trình đặt lịch">
        {[
          { num: 1, label: '1. Dịch vụ & Gói' },
          { num: 2, label: '2. Tiện ích' },
          { num: 3, label: '3. Địa chỉ & Lịch' },
          { num: 4, label: '4. Xác nhận' },
        ].map((item) => (
          <div
            key={item.num}
            className={`ch-step ${step === item.num ? 'ch-step-active' : step > item.num ? 'ch-step-done' : ''}`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {submitError ? (
        <div className="ch-alert ch-alert-error" role="alert">
          {submitError}
        </div>
      ) : null}

      <div className="ch-book-split">
        <div className="ch-card">
          {step === 1 ? (
            <div>
              <FormSelect
                label="Chọn dịch vụ vệ sinh"
                value={String(selectedService?.id ?? '')}
                onChange={(e) => void handleSelectService(Number(e.target.value))}
                options={services.map((s) => ({ value: String(s.id), label: s.name }))}
              />

              {activePackages.length > 0 ? (
                <div className="ch-form-field">
                  <span className="ch-form-label">Chọn gói dịch vụ</span>
                  <div className="ch-option-grid">
                    {activePackages.map((pkg) => (
                      <label
                        key={pkg.id}
                        className={`ch-choice-card ${selectedPackageId === pkg.id ? 'ch-choice-active' : ''}`}
                      >
                        <input
                          type="radio"
                          name="packageId"
                          checked={selectedPackageId === pkg.id}
                          onChange={() => setSelectedPackageId(pkg.id)}
                        />
                        <div>
                          <strong>{pkg.name}</strong>
                          <p className="ch-muted">
                            {formatVnd(Number(pkg.price))} · {pkg.durationMinutes} phút
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="ch-step-footer">
                <span className="ch-muted">Bước 1 / 4</span>
                <PrimaryButton type="button" onClick={() => setStep(2)} disabled={!selectedService}>
                  Tiếp tục
                </PrimaryButton>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <h3 className="ch-sub-title">Chọn tiện ích bổ sung</h3>
              {activeOptions.length === 0 ? (
                <p className="ch-muted">Dịch vụ này không có tiện ích bổ sung.</p>
              ) : (
                <div className="ch-option-grid">
                  {activeOptions.map((opt) => (
                    <label
                      key={opt.id}
                      className={`ch-choice-card ${selectedOptionIds.includes(opt.id) ? 'ch-choice-active' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedOptionIds.includes(opt.id)}
                        onChange={() => toggleOption(opt.id)}
                      />
                      <div>
                        <strong>{opt.name}</strong>
                        <p className="ch-muted">
                          +{formatVnd(Number(opt.price))} · +{opt.durationMinutes} phút
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              <div className="ch-step-footer">
                <PrimaryButton type="button" variant="secondary" onClick={() => setStep(1)}>
                  Quay lại
                </PrimaryButton>
                <PrimaryButton type="button" onClick={() => setStep(3)}>
                  Tiếp tục
                </PrimaryButton>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div>
              {addresses.length === 0 ? (
                <EmptyState
                  title="Bạn chưa có địa chỉ thực hiện dịch vụ"
                  description="Vui lòng thêm địa chỉ trước khi đặt lịch."
                  action={
                    <Link href="/addresses" className="ch-btn ch-btn-primary">
                      Thêm địa chỉ ngay
                    </Link>
                  }
                />
              ) : (
                <>
                  <FormSelect
                    label="Địa chỉ thực hiện dịch vụ"
                    value={String(selectedAddressId ?? '')}
                    onChange={(e) => setSelectedAddressId(Number(e.target.value))}
                    options={addresses.map((a) => ({
                      value: String(a.id),
                      label: `${a.recipientName} (${a.phone}) — ${a.fullAddress}`,
                    }))}
                  />
                  <div className="ch-form-grid">
                    <FormInput
                      label="Ngày thực hiện"
                      type="date"
                      min={getTomorrowDate()}
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      required
                    />
                    <FormSelect
                      label="Khung giờ"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      options={TIME_SLOTS}
                    />
                  </div>
                  <FormInput
                    label="Ghi chú cho nhân viên"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Ví dụ: Gọi trước 15 phút..."
                  />
                </>
              )}

              <div className="ch-step-footer">
                <PrimaryButton type="button" variant="secondary" onClick={() => setStep(2)}>
                  Quay lại
                </PrimaryButton>
                <PrimaryButton
                  type="button"
                  disabled={!selectedAddressId || !scheduledDate}
                  onClick={() => setStep(4)}
                >
                  Xem xác nhận
                </PrimaryButton>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div>
              <h3 className="ch-sub-title">Kiểm tra &amp; xác nhận đặt lịch</h3>
              <div className="ch-summary-list">
                <p>
                  <strong>Dịch vụ:</strong> {selectedService?.name}
                  {selectedPackage ? ` — ${selectedPackage.name}` : ''}
                </p>
                <p>
                  <strong>Thời lượng dự kiến:</strong> {estimatedDuration} phút
                </p>
                <p>
                  <strong>Ngày &amp; giờ:</strong> {scheduledDate} ({timeSlot})
                </p>
                <p>
                  <strong>Địa chỉ:</strong> {selectedAddress?.fullAddress}
                </p>
              </div>

              <div className="ch-step-footer">
                <PrimaryButton type="button" variant="secondary" onClick={() => setStep(3)}>
                  Quay lại chỉnh sửa
                </PrimaryButton>
                <PrimaryButton
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmOrder()}
                >
                  {submitting ? 'Đang tạo đơn...' : 'Xác nhận đặt dịch vụ'}
                </PrimaryButton>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="ch-book-summary" aria-label="Tóm tắt đặt lịch">
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--ch-text)' }}>
            Tóm tắt dịch vụ đã chọn
          </h3>
          <div style={{ display: 'grid', gap: '10px', fontSize: '14px', color: 'var(--ch-body)' }}>
            <div>
              <span className="ch-muted">Dịch vụ:</span>{' '}
              <strong>{selectedService?.name ?? '—'}</strong>
            </div>
            {selectedPackage ? (
              <div>
                <span className="ch-muted">Gói:</span> <strong>{selectedPackage.name}</strong>
              </div>
            ) : null}
            <div>
              <span className="ch-muted">Tiện ích đã chọn:</span>{' '}
              <strong>{selectedOptionIds.length}</strong>
            </div>
            <div>
              <span className="ch-muted">Thời gian:</span>{' '}
              <strong>
                {scheduledDate} · {timeSlot}
              </strong>
            </div>
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--ch-tint-border)' }}>
              <div className="ch-muted">Tạm tính</div>
              <div
                className="ch-num"
                style={{ fontSize: '22px', fontWeight: 800, color: 'var(--ch-blue)' }}
              >
                {formatVnd(estimatedTotal)}
              </div>
              <div className="ch-muted">Thời lượng dự kiến: {estimatedDuration} phút</div>
            </div>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}

export default function BookingPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<Loading />}>
        <BookingWizard />
      </Suspense>
    </ProtectedRoute>
  );
}
