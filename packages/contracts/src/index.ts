export type AppRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export interface AuthenticatedPrincipal {
  userId: number;
  email: string;
  role: AppRole;
  tokenId: string;
}

export interface AuthUserDto {
  id: number;
  email: string;
  phone: string | null;
  role: AppRole;
  status: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING_VERIFICATION';
  createdAt?: string;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AuthUserDto;
}

export type UserGender = 'MALE' | 'FEMALE' | 'OTHER' | 'UNSPECIFIED';

export type UserAccountStatus = 'ACTIVE' | 'LOCKED' | 'INACTIVE';

export interface UserProfileDto {
  id: number;
  userCode: string;
  email: string;
  phone: string | null;
  role: AppRole;
  status: UserAccountStatus;
  fullName: string;
  avatarUrl: string | null;
  gender: UserGender;
  dateOfBirth: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserAddressDto {
  id: number;
  userId: number;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
  fullAddress: string;
  note: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CatalogCategoryStatus = 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';

export type CatalogServiceStatus = 'ACTIVE' | 'HIDDEN' | 'INACTIVE';

export type CatalogOptionType = 'PACKAGE_TIER' | 'ADDON' | 'PROPERTY_SIZE';

export interface CatalogCategoryDto {
  id: number;
  parentId: number | null;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  status: CatalogCategoryStatus;
  children?: CatalogCategoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CatalogServiceImageDto {
  id: number;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface CatalogPackageDto {
  id: number;
  serviceId: number;
  code: string;
  name: string;
  description: string | null;
  price: string;
  currency: string;
  durationMinutes: number;
  priceDelta: string;
  durationDeltaMinutes: number;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogOptionDto {
  id: number;
  serviceId: number;
  code: string;
  name: string;
  description: string | null;
  optionType: Exclude<CatalogOptionType, 'PACKAGE_TIER'>;
  price: string;
  currency: string;
  durationMinutes: number;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogPriceHistoryDto {
  id: number;
  serviceId: number;
  serviceOptionId: number | null;
  priceName: string;
  unitPrice: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

export interface CatalogServiceDto {
  id: number;
  categoryId: number;
  categoryName?: string;
  code: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  unitLabel: string;
  basePrice: string;
  currency: string;
  baseDurationMinutes: number;
  minQuantity: string;
  maxQuantity: string | null;
  requiredStaffCount: number;
  status: CatalogServiceStatus;
  sortOrder: number;
  images: CatalogServiceImageDto[];
  packages?: CatalogPackageDto[];
  options?: CatalogOptionDto[];
  priceHistory?: CatalogPriceHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ProductCategoryStatus = 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';

export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export type ProductVariantStatus = 'ACTIVE' | 'INACTIVE';

export interface ProductCategoryDto {
  id: number;
  parentId: number | null;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  status: ProductCategoryStatus;
  children?: ProductCategoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductAttributeDto {
  id: number;
  attributeKey: string;
  attributeLabel: string;
  attributeValue: string;
  sortOrder: number;
}

export interface ProductImageDto {
  id: number;
  variantId: number | null;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariantDto {
  id: number;
  productId: number;
  sku: string;
  variantName: string;
  price: string;
  compareAtPrice: string | null;
  currency: string;
  weightGrams: number | null;
  isDefault: boolean;
  status: ProductVariantStatus;
  sortOrder: number;
  attributes: ProductAttributeDto[];
  images: ProductImageDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductPriceHistoryDto {
  id: number;
  productId: number;
  variantId: number | null;
  price: string;
  compareAtPrice: string | null;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  changeReason: string | null;
}

export interface ProductDto {
  id: number;
  categoryId: number;
  categoryName?: string;
  sku: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  brand: string | null;
  unitLabel: string;
  basePrice: string;
  compareAtPrice: string | null;
  currency: string;
  hasVariants: boolean;
  status: ProductStatus;
  attributes: ProductAttributeDto[];
  images: ProductImageDto[];
  variants?: ProductVariantDto[];
  priceHistory?: ProductPriceHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export type ServiceOrderStatus =
  'PENDING' | 'CONFIRMED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type ProductOrderStatus =
  'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export type OrderPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';

export interface OrderStatusHistoryDto {
  id: number;
  fromStatus: string | null;
  toStatus: string;
  actorType: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SYSTEM';
  actorUserId: number | null;
  reason: string | null;
  createdAt: string;
}

export interface ServiceOrderItemDto {
  id: number;
  serviceId: number;
  serviceOptionId: number | null;
  serviceCodeSnapshot: string;
  serviceNameSnapshot: string;
  optionNameSnapshot: string | null;
  unitLabelSnapshot: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  durationMinutesSnapshot: number;
}

export interface ServiceOrderAddressDto {
  sourceAddressId: number | null;
  contactName: string;
  contactPhone: string;
  provinceName: string;
  districtName: string;
  wardName: string;
  streetAddress: string;
  fullAddress: string;
}

export interface ServiceOrderDto {
  id: number;
  orderCode: string;
  idempotencyKey: string;
  customerId: number;
  scheduledStartAt: string;
  scheduledEndAt: string;
  estimatedDurationMinutes: number;
  requiredStaffCount: number;
  subtotalAmount: string;
  discountAmount: string;
  totalAmount: string;
  currency: string;
  orderStatus: ServiceOrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  items: ServiceOrderItemDto[];
  address: ServiceOrderAddressDto | null;
  statusHistory?: OrderStatusHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductOrderItemDto {
  id: number;
  productId: number;
  variantId: number | null;
  skuSnapshot: string;
  productNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitLabelSnapshot: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface ProductOrderAddressDto {
  sourceAddressId: number | null;
  recipientName: string;
  recipientPhone: string;
  provinceName: string;
  districtName: string;
  wardName: string;
  streetAddress: string;
  fullAddress: string;
  deliveryNote: string | null;
}

export interface ProductOrderDto {
  id: number;
  orderCode: string;
  idempotencyKey: string;
  customerId: number;
  subtotalAmount: string;
  shippingFee: string;
  discountAmount: string;
  totalAmount: string;
  currency: string;
  orderStatus: ProductOrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethodCode;
  customerNote: string | null;
  cancellationReason: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  items: ProductOrderItemDto[];
  address: ProductOrderAddressDto | null;
  statusHistory?: OrderStatusHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export type StaffWorkStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE';

export type StaffLeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type StaffScheduleStatus =
  'ASSIGNED' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface StaffSkillDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
  serviceCode: string | null;
  isActive: boolean;
  proficiencyLevel?: 'BASIC' | 'INTERMEDIATE' | 'EXPERT';
}

export interface StaffProfileDto {
  id: number;
  userId: number;
  staffCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  serviceZone: string;
  bio: string | null;
  avatarUrl: string | null;
  experienceYears: number;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  workStatus: StaffWorkStatus;
  isAcceptingJobs: boolean;
  joinedAt: string;
  skills?: StaffSkillDto[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffAvailabilityDto {
  id: number;
  staffId: number;
  dayOfWeek: number | null;
  specificDate: string | null;
  startTime: string;
  endTime: string;
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE';
  note: string | null;
}

export interface StaffLeaveRequestDto {
  id: number;
  staffId: number;
  startAt: string;
  endAt: string;
  reason: string;
  status: StaffLeaveStatus;
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface StaffJobNoteDto {
  id: number;
  scheduleId: number;
  staffId: number;
  serviceOrderId: number;
  note: string;
  createdAt: string;
}

export interface StaffAssignmentDto {
  id: number;
  staffId: number;
  serviceOrderId: number;
  serviceOrderCode: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  scheduleStatus: StaffScheduleStatus;
  customerAddressSummary: string;
  notes?: StaffJobNoteDto[];
  createdAt: string;
  updatedAt: string;
}

export type InventoryReservationStatus = 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED';

export interface InventoryItemDto {
  id: number;
  warehouseId: number;
  productId: number;
  variantId: number | null;
  sku: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  minimumStockLevel: number;
  isLowStock: boolean;
  quantitySold?: number;
  updatedAt: string;
}

export interface InventoryMovementDto {
  id: number;
  transactionCode: string;
  movementType: string;
  quantity: number;
  onHandBefore: number;
  onHandAfter: number;
  reservedBefore: number;
  reservedAfter: number;
  referenceType: string;
  referenceId: string;
  actorUserId: number | null;
  note: string | null;
  createdAt: string;
}

export interface InventoryReservationDto {
  id: number;
  reservationCode: string;
  idempotencyKey: string;
  inventoryItemId: number;
  sku: string;
  productOrderId: number | null;
  productOrderCode: string;
  customerId: number;
  quantity: number;
  status: InventoryReservationStatus;
  expiresAt: string;
  committedAt: string | null;
  releasedAt: string | null;
  releaseReason: string | null;
  createdAt: string;
}

export type PaymentMethodCode = 'CASH' | 'BANK_TRANSFER' | 'VNPAY';

export type ServiceIdentifier =
  | 'api-gateway'
  | 'auth-service'
  | 'user-service'
  | 'catalog-service'
  | 'product-service'
  | 'order-service'
  | 'staff-service'
  | 'inventory-service'
  | 'payment-service';

export interface ApiSuccessEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
  correlationId: string;
}

export type DependencyCheckState = 'up' | 'down' | 'degraded' | 'not_configured';

export interface DatabaseHealthStatus {
  schema: string;
  status: DependencyCheckState;
  latencyMs?: number;
  expectedTables?: number;
  verifiedTables?: number;
  appliedMigrations?: number;
  poolClosed?: boolean;
  message?: string;
}

export interface ServiceHealthPayload {
  service: ServiceIdentifier;
  status: 'ok' | 'degraded';
  applicationStatus: 'alive';
  ready: boolean;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  responsibility: string;
  database?: DatabaseHealthStatus;
}

export interface GatewayDownstreamStatus {
  service: Exclude<ServiceIdentifier, 'api-gateway'>;
  url: string;
  status: 'up' | 'down' | 'degraded';
  httpStatus?: number;
  latencyMs: number;
  databaseSchema?: string;
  databaseStatus?: DependencyCheckState;
}

export interface GatewayAggregatedHealthPayload extends ServiceHealthPayload {
  downstream: GatewayDownstreamStatus[];
}

export type PaymentLifecycleStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export interface PaymentRefundDto {
  id: number;
  refundCode: string;
  paymentId: number;
  amount: string;
  reason: string;
  status: 'SUCCEEDED' | 'FAILED';
  refundedByUserId: number;
  createdAt: string;
}

export interface BankTransferInstructionDto {
  bankName: string;
  accountNumber: string;
  accountName: string;
  reference: string;
  content: string;
  amount: string;
  expiresAt: string | null;
}

export interface PaymentDto {
  id: number;
  paymentCode: string;
  idempotencyKey: string;
  orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
  orderId: number;
  orderCode: string;
  customerId: number;
  methodCode: PaymentMethodCode;
  amount: string;
  paidAmount: string;
  refundedAmount: string;
  status: PaymentLifecycleStatus;
  transactionRef: string | null;
  paymentUrl?: string | null;
  bankTransfer?: BankTransferInstructionDto | null;
  paidAt: string | null;
  confirmedByUserId: number | null;
  refunds?: PaymentRefundDto[];
  createdAt: string;
  updatedAt: string;
}
