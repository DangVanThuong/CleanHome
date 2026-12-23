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
  PrimaryButton,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';
import { orderService } from '@/services/order.service';
import { userService } from '@/services/user.service';

const TIME_SLOTS = [
  { value: '08:00-10:00', label: '08:00 – 10:00', period: 'Buổi sáng' },
  { value: '10:00-12:00', label: '10:00 – 12:00', period: 'Trưa sớm' },
  { value: '13:30-15:30', label: '13:30 – 15:30', period: 'Đầu chiều' },
  { value: '16:00-18:00', label: '16:00 – 18:00', period: 'Cuối chiều' },
] as const;

const STEPS = [
  { num: 1 as const, label: '1. Dịch vụ & Gói' },
  { num: 2 as const, label: '2. Tiện ích thêm' },
  { num: 3 as const, label: '3. Địa chỉ & Lịch' },
  { num: 4 as const, label: '4. Xác nhận' },
];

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
  const preselectedPackageId = Number(searchParams.get('packageId') ?? '0');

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
        const activePkgs = (detail.packages ?? []).filter((p) => p.isActive);
        const matchedPkg = activePkgs.find((p) => p.id === preselectedPackageId);
        const firstPkg = activePkgs[0];
        setSelectedPackageId(matchedPkg ? matchedPkg.id : firstPkg ? firstPkg.id : null);
      }
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Không thể tải dữ liệu đặt lịch.');
    } finally {
      setLoading(false);
    }
  }, [preselectedServiceId, preselectedPackageId]);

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
      <div className="ch-container" style={{ padding: '48px 0' }}>
        <Loading label="Đang chuẩn bị quy trình đặt lịch..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="ch-container" style={{ padding: '48px 0' }}>
        <ErrorState message={loadError} onRetry={() => void loadInitial()} />
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="ch-container" style={{ padding: '48px 0' }}>
        <EmptyState title="Hiện chưa có dịch vụ khả dụng" />
      </div>
    );
  }

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;
  const selectedOptionsList = activeOptions.filter((o) => selectedOptionIds.includes(o.id));

  return (
    <div>
      <section className="cm-page-header">
        <div className="ch-container cm-page-header-inner">
          <div>
            <nav className="cm-breadcrumb" aria-label="Điều hướng phân cấp">
              <Link href="/">Trang chủ</Link>
              <span>/</span>
              <Link href="/services">Dịch vụ</Link>
              <span>/</span>
              <span>Đặt lịch</span>
            </nav>
            <h1 className="cm-sec-title">Đặt lịch dịch vụ</h1>
            <p className="cm-sec-sub">
              Hoàn tất 4 bước đơn giản và kiểm tra tạm tính trực tiếp ở cột bên phải.
            </p>
          </div>
        </div>
      </section>

      <div className="ch-container" style={{ paddingBottom: '36px' }}>
        <div className="cm-stepper" role="tablist" aria-label="Tiến trình đặt lịch">
          {STEPS.map((item) => {
            const isActive = step === item.num;
            const isDone = step > item.num;
            const canJump = item.num < step;
            return (
              <button
                key={item.num}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={!canJump && !isActive}
                onClick={() => {
                  if (canJump) setStep(item.num);
                }}
                className={`cm-step-pill ${isActive ? 'is-active' : isDone ? 'is-done' : ''}`}
                style={{ cursor: canJump ? 'pointer' : 'default' }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {submitError ? (
          <div className="ch-alert ch-alert-error" role="alert" style={{ marginBottom: '20px' }}>
            {submitError}
          </div>
        ) : null}

        <div className="cm-detail-layout">
          <div className="cm-card" style={{ padding: '26px' }}>
            {/* Step 1 */}
            {step === 1 ? (
              <div style={{ display: 'grid', gap: '20px' }}>
                <div>
                  <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700 }}>
                    Chọn dịch vụ &amp; gói thực hiện
                  </h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                    Lựa chọn dịch vụ chính và gói phù hợp với diện tích không gian.
                  </p>
                </div>

                <FormSelect
                  label="Dịch vụ vệ sinh"
                  value={String(selectedService?.id ?? '')}
                  onChange={(e) => void handleSelectService(Number(e.target.value))}
                  options={services.map((s) => ({ value: String(s.id), label: s.name }))}
                />

                {activePackages.length > 0 ? (
                  <div>
                    <span className="ch-form-label" style={{ display: 'block', marginBottom: '10px' }}>
                      Chọn gói dịch vụ
                    </span>
                    <div className="cm-choice-list">
                      {activePackages.map((pkg) => {
                        const active = selectedPackageId === pkg.id;
                        return (
                          <label
                            key={pkg.id}
                            className={`cm-choice-row ${active ? 'is-active' : ''}`}
                          >
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                              <input
                                type="radio"
                                name="packageId"
                                checked={active}
                                onChange={() => setSelectedPackageId(pkg.id)}
                                style={{ marginTop: '3px', accentColor: '#0F766E' }}
                              />
                              <div>
                                <strong style={{ display: 'block', fontSize: '14.5px' }}>
                                  {pkg.name}
                                </strong>
                                {pkg.description ? (
                                  <span style={{ fontSize: '13px', color: 'var(--cm-muted)' }}>
                                    {pkg.description}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <strong
                                className="ch-num"
                                style={{ display: 'block', color: 'var(--cm-primary)' }}
                              >
                                {formatVnd(Number(pkg.price))}
                              </strong>
                              <span style={{ fontSize: '12px', color: 'var(--cm-muted)' }}>
                                {pkg.durationMinutes} phút
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="ch-step-footer" style={{ paddingTop: '16px', borderTop: '1px solid var(--cm-border)' }}>
                  <span style={{ fontSize: '13px', color: 'var(--cm-muted)' }}>Bước 1 / 4</span>
                  <PrimaryButton
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={!selectedService}
                  >
                    Tiếp tục →
                  </PrimaryButton>
                </div>
              </div>
            ) : null}

            {/* Step 2 */}
            {step === 2 ? (
              <div style={{ display: 'grid', gap: '20px' }}>
                <div>
                  <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700 }}>
                    Chọn tiện ích bổ sung
                  </h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                    Bạn có thể bỏ qua bước này nếu không cần thêm hạng mục phụ.
                  </p>
                </div>

                {activeOptions.length === 0 ? (
                  <div
                    style={{
                      padding: '20px',
                      borderRadius: '12px',
                      background: 'var(--cm-bg)',
                      border: '1px solid var(--cm-border)',
                      color: 'var(--cm-muted)',
                      fontSize: '14px',
                    }}
                  >
                    Dịch vụ này hiện không có tiện ích bổ sung. Nhấn Tiếp tục để chọn địa chỉ và
                    lịch hẹn.
                  </div>
                ) : (
                  <div className="cm-choice-list">
                    {activeOptions.map((opt) => {
                      const checked = selectedOptionIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className={`cm-choice-row ${checked ? 'is-active' : ''}`}
                        >
                          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOption(opt.id)}
                              style={{ marginTop: '3px', accentColor: '#0F766E' }}
                            />
                            <div>
                              <strong style={{ display: 'block', fontSize: '14.5px' }}>
                                {opt.name}
                              </strong>
                              <span style={{ fontSize: '12.5px', color: 'var(--cm-muted)' }}>
                                {opt.optionType}
                              </span>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <strong className="ch-num" style={{ display: 'block' }}>
                              +{formatVnd(Number(opt.price))}
                            </strong>
                            <span style={{ fontSize: '12px', color: 'var(--cm-muted)' }}>
                              +{opt.durationMinutes} phút
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="ch-step-footer" style={{ paddingTop: '16px', borderTop: '1px solid var(--cm-border)' }}>
                  <PrimaryButton type="button" variant="secondary" onClick={() => setStep(1)}>
                    ← Quay lại
                  </PrimaryButton>
                  <PrimaryButton type="button" onClick={() => setStep(3)}>
                    Tiếp tục →
                  </PrimaryButton>
                </div>
              </div>
            ) : null}

            {/* Step 3 */}
            {step === 3 ? (
              <div style={{ display: 'grid', gap: '20px' }}>
                <div>
                  <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700 }}>
                    Địa chỉ &amp; thời gian thực hiện
                  </h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                    Chọn địa chỉ thực hiện dịch vụ, ngày mong muốn và khung giờ phù hợp.
                  </p>
                </div>

                {addresses.length === 0 ? (
                  <EmptyState
                    title="Bạn chưa có địa chỉ thực hiện dịch vụ"
                    description="Vui lòng thêm ít nhất một địa chỉ trong sổ địa chỉ trước khi đặt lịch."
                    action={
                      <Link href="/addresses" className="cm-btn cm-btn-primary">
                        Thêm địa chỉ ngay
                      </Link>
                    }
                  />
                ) : (
                  <>
                    <div>
                      <FormSelect
                        label="Địa chỉ thực hiện dịch vụ"
                        value={String(selectedAddressId ?? '')}
                        onChange={(e) => setSelectedAddressId(Number(e.target.value))}
                        options={addresses.map((a) => ({
                          value: String(a.id),
                          label: `${a.recipientName} (${a.phone}) — ${a.fullAddress}`,
                        }))}
                      />
                      <div style={{ marginTop: '6px' }}>
                        <Link
                          href="/addresses"
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: 'var(--cm-primary)',
                            textDecoration: 'none',
                          }}
                        >
                          + Quản lý hoặc thêm địa chỉ mới
                        </Link>
                      </div>
                    </div>

                    <FormInput
                      label="Ngày thực hiện"
                      type="date"
                      min={getTomorrowDate()}
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      required
                    />

                    <div>
                      <span className="ch-form-label" style={{ display: 'block', marginBottom: '10px' }}>
                        Khung giờ thực hiện
                      </span>
                      <div className="cm-slot-grid" role="radiogroup" aria-label="Chọn khung giờ">
                        {TIME_SLOTS.map((slot) => {
                          const active = timeSlot === slot.value;
                          return (
                            <button
                              key={slot.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setTimeSlot(slot.value)}
                              className={`cm-slot-btn ${active ? 'is-active' : ''}`}
                            >
                              <div className="ch-num">{slot.label}</div>
                              <div
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: 500,
                                  opacity: active ? 0.9 : 0.7,
                                  marginTop: '2px',
                                }}
                              >
                                {slot.period}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormInput
                      label="Ghi chú cho nhân viên (không bắt buộc)"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="Ví dụ: Gọi trước 15 phút, nhà có thú cưng..."
                    />
                  </>
                )}

                <div className="ch-step-footer" style={{ paddingTop: '16px', borderTop: '1px solid var(--cm-border)' }}>
                  <PrimaryButton type="button" variant="secondary" onClick={() => setStep(2)}>
                    ← Quay lại
                  </PrimaryButton>
                  <PrimaryButton
                    type="button"
                    disabled={!selectedAddressId || !scheduledDate}
                    onClick={() => setStep(4)}
                  >
                    Xem xác nhận →
                  </PrimaryButton>
                </div>
              </div>
            ) : null}

            {/* Step 4 */}
            {step === 4 ? (
              <div style={{ display: 'grid', gap: '20px' }}>
                <div>
                  <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700 }}>
                    Kiểm tra &amp; xác nhận đặt lịch
                  </h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                    Vui lòng rà soát thông tin trước khi tạo đơn dịch vụ.
                  </p>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gap: '12px',
                    padding: '18px',
                    borderRadius: '14px',
                    background: 'var(--cm-bg)',
                    border: '1px solid var(--cm-border)',
                    fontSize: '14px',
                  }}
                >
                  <div>
                    <span style={{ color: 'var(--cm-muted)' }}>Dịch vụ: </span>
                    <strong>
                      {selectedService?.name}
                      {selectedPackage ? ` — ${selectedPackage.name}` : ''}
                    </strong>
                  </div>
                  {selectedOptionsList.length > 0 ? (
                    <div>
                      <span style={{ color: 'var(--cm-muted)' }}>Tiện ích bổ sung: </span>
                      <strong>{selectedOptionsList.map((o) => o.name).join(', ')}</strong>
                    </div>
                  ) : null}
                  <div>
                    <span style={{ color: 'var(--cm-muted)' }}>Thời gian: </span>
                    <strong className="ch-num">
                      {scheduledDate} · {timeSlot}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--cm-muted)' }}>Thời lượng dự kiến: </span>
                    <strong>{estimatedDuration} phút</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--cm-muted)' }}>Địa chỉ: </span>
                    <strong>
                      {selectedAddress
                        ? `${selectedAddress.recipientName} (${selectedAddress.phone}) — ${selectedAddress.fullAddress}`
                        : '—'}
                    </strong>
                  </div>
                  {customerNote.trim() ? (
                    <div>
                      <span style={{ color: 'var(--cm-muted)' }}>Ghi chú: </span>
                      <span>{customerNote.trim()}</span>
                    </div>
                  ) : null}
                </div>

                <div className="ch-step-footer" style={{ paddingTop: '16px', borderTop: '1px solid var(--cm-border)' }}>
                  <PrimaryButton type="button" variant="secondary" onClick={() => setStep(3)}>
                    ← Chỉnh sửa lịch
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

          {/* Sticky Summary */}
          <aside className="cm-sticky-summary" aria-label="Tóm tắt đặt lịch">
            <div>
              <span className="cm-sec-eyebrow">Tóm tắt đơn đặt lịch</span>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
                {selectedService?.name ?? 'Chưa chọn dịch vụ'}
              </h3>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '10px',
                fontSize: '13.5px',
                paddingTop: '12px',
                borderTop: '1px solid var(--cm-border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Gói dịch vụ</span>
                <strong style={{ textAlign: 'right' }}>
                  {selectedPackage ? selectedPackage.name : 'Tiêu chuẩn'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Tiện ích thêm</span>
                <strong>{selectedOptionIds.length} mục</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Lịch hẹn</span>
                <strong className="ch-num" style={{ textAlign: 'right' }}>
                  {scheduledDate} · {timeSlot}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Thời lượng dự kiến</span>
                <strong>~{estimatedDuration} phút</strong>
              </div>
            </div>

            <div
              style={{
                paddingTop: '14px',
                borderTop: '1px solid var(--cm-border)',
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: '13.5px', color: 'var(--cm-muted)' }}>Tạm tính</span>
              <strong
                className="ch-num"
                style={{ fontSize: '24px', fontWeight: 800, color: 'var(--cm-primary)' }}
              >
                {formatVnd(estimatedTotal)}
              </strong>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<Loading label="Đang tải trang đặt lịch..." />}>
        <BookingWizard />
      </Suspense>
    </ProtectedRoute>
  );
}
