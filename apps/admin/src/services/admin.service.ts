import type {
  CatalogCategoryDto,
  CatalogServiceDto,
  PaginationMeta,
  PaymentDto,
  ProductCategoryDto,
  ProductDto,
  ProductOrderDto,
  ProductVariantDto,
  ServiceOrderDto,
  StaffProfileDto,
  UserProfileDto,
} from '@cleanhome/contracts';
import { adminAppEnv } from '@/config/env';
import { apiRequest, getAccessToken } from '@/lib/api-client';

export interface InventoryItemDto {
  id: number;
  sku: string;
  productId: number;
  variantId: number | null;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  minimumStockLevel: number;
  quantitySold?: number;
  updatedAt: string;
}

export const adminService = {
  async uploadImage(file: File): Promise<string> {
    const token = getAccessToken();
    const res = await fetch(`${adminAppEnv.apiGatewayUrl}/uploads/images`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: file,
    });
    const json = (await res.json().catch(() => null)) as {
      data?: { imageUrl?: string };
      error?: { message?: string };
    } | null;
    if (!res.ok || !json?.data?.imageUrl) {
      throw new Error(json?.error?.message || 'Không thể tải ảnh lên.');
    }
    return json.data.imageUrl;
  },

  // Users
  async listUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<{ items: UserProfileDto[]; meta: PaginationMeta }> {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString();
    const res = await apiRequest<UserProfileDto[]>(`/users${qs ? `?${qs}` : ''}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async getUserById(id: number): Promise<UserProfileDto> {
    const res = await apiRequest<UserProfileDto>(`/users/${id}`);
    return res.data;
  },

  // Catalog
  async listServiceCategories(params?: {
    search?: string;
    includeInactive?: boolean;
  }): Promise<CatalogCategoryDto[]> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.includeInactive) q.set('includeInactive', 'true');
    const qs = q.toString();
    const res = await apiRequest<CatalogCategoryDto[]>(`/catalog/categories${qs ? `?${qs}` : ''}`);
    return res.data;
  },
  async createServiceCategory(payload: {
    name: string;
    description?: string;
  }): Promise<CatalogCategoryDto> {
    const res = await apiRequest<CatalogCategoryDto>('/catalog/categories', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async updateServiceCategory(
    id: number,
    patch: {
      name?: string;
      description?: string | null;
      status?: 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
    },
  ): Promise<CatalogCategoryDto> {
    const res = await apiRequest<CatalogCategoryDto>(`/catalog/categories/${id}`, {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },
  async deleteServiceCategory(id: number): Promise<void> {
    await apiRequest<unknown>(`/catalog/categories/${id}`, { method: 'DELETE' });
  },
  async listServices(
    page = 1,
    limit = 20,
  ): Promise<{ items: CatalogServiceDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<CatalogServiceDto[]>(
      `/catalog/services?page=${page}&limit=${limit}`,
    );
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async createService(payload: {
    categoryId: number;
    name: string;
    basePrice: number;
    baseDurationMinutes: number;
    unitLabel?: string;
    shortDescription?: string;
  }): Promise<CatalogServiceDto> {
    const res = await apiRequest<CatalogServiceDto>('/catalog/services', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async updateService(
    id: number,
    patch: {
      name?: string;
      basePrice?: number;
      baseDurationMinutes?: number;
      status?: 'ACTIVE' | 'HIDDEN' | 'INACTIVE';
      shortDescription?: string | null;
    },
  ): Promise<CatalogServiceDto> {
    const res = await apiRequest<CatalogServiceDto>(`/catalog/services/${id}`, {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },
  async deleteService(id: number): Promise<void> {
    await apiRequest<unknown>(`/catalog/services/${id}`, { method: 'DELETE' });
  },

  // Products
  async listProductCategories(params?: {
    search?: string;
    includeInactive?: boolean;
  }): Promise<ProductCategoryDto[]> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.includeInactive) q.set('includeInactive', 'true');
    const qs = q.toString();
    const res = await apiRequest<ProductCategoryDto[]>(`/products/categories${qs ? `?${qs}` : ''}`);
    return res.data;
  },
  async createProductCategory(payload: {
    name: string;
    description?: string;
  }): Promise<ProductCategoryDto> {
    const res = await apiRequest<ProductCategoryDto>('/products/categories', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async updateProductCategory(
    id: number,
    patch: {
      name?: string;
      description?: string | null;
      status?: 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
    },
  ): Promise<ProductCategoryDto> {
    const res = await apiRequest<ProductCategoryDto>(`/products/categories/${id}`, {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },
  async deleteProductCategory(id: number): Promise<void> {
    await apiRequest<unknown>(`/products/categories/${id}`, { method: 'DELETE' });
  },
  async listProducts(page = 1, limit = 20): Promise<{ items: ProductDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<ProductDto[]>(
      `/products?page=${page}&limit=${limit}&includeInactive=true`,
    );
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async createProduct(payload: {
    categoryId: number;
    sku: string;
    name: string;
    basePrice: number;
    unitLabel?: string;
    brand?: string;
    shortDescription?: string;
    images?: Array<{ imageUrl: string; isPrimary?: boolean }>;
  }): Promise<ProductDto> {
    const res = await apiRequest<ProductDto>('/products', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async updateProduct(
    id: number,
    patch: {
      name?: string;
      basePrice?: number;
      status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
      brand?: string | null;
      shortDescription?: string | null;
    },
  ): Promise<ProductDto> {
    const res = await apiRequest<ProductDto>(`/products/${id}`, {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },
  async deleteProduct(id: number): Promise<void> {
    await apiRequest<unknown>(`/products/${id}`, { method: 'DELETE' });
  },
  async createVariant(
    productId: number,
    payload: {
      sku: string;
      variantName: string;
      price: number;
      isDefault?: boolean;
      status?: 'ACTIVE' | 'INACTIVE';
      attributes?: Array<{
        attributeKey: string;
        attributeLabel: string;
        attributeValue: string;
        sortOrder?: number;
      }>;
    },
  ): Promise<ProductVariantDto> {
    const res = await apiRequest<ProductVariantDto>(`/products/${productId}/variants`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async updateVariant(
    variantId: number,
    patch: {
      variantName?: string;
      price?: number;
      status?: 'ACTIVE' | 'INACTIVE';
      isDefault?: boolean;
    },
  ): Promise<ProductVariantDto> {
    const res = await apiRequest<ProductVariantDto>(`/products/variants/${variantId}`, {
      method: 'PATCH',
      body: patch,
    });
    return res.data;
  },
  async deleteVariant(variantId: number): Promise<void> {
    await apiRequest<unknown>(`/products/variants/${variantId}`, { method: 'DELETE' });
  },

  // Orders
  async listServiceOrders(
    page = 1,
    limit = 20,
  ): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<ServiceOrderDto[]>(
      `/orders/admin/services?page=${page}&limit=${limit}`,
    );
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async updateServiceOrderStatus(id: number, status: string): Promise<ServiceOrderDto> {
    const res = await apiRequest<ServiceOrderDto>(`/orders/admin/services/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return res.data;
  },
  async listProductOrders(
    page = 1,
    limit = 20,
  ): Promise<{ items: ProductOrderDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<ProductOrderDto[]>(
      `/orders/admin/products?page=${page}&limit=${limit}`,
    );
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async updateProductOrderStatus(id: number, status: string): Promise<ProductOrderDto> {
    const res = await apiRequest<ProductOrderDto>(`/orders/admin/products/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return res.data;
  },

  // Staff
  async listStaff(
    page = 1,
    limit = 20,
  ): Promise<{ items: StaffProfileDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<StaffProfileDto[]>(`/staff?page=${page}&limit=${limit}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async updateStaffStatus(
    id: number,
    workStatus: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE',
  ): Promise<StaffProfileDto> {
    const res = await apiRequest<StaffProfileDto>(`/staff/${id}/status`, {
      method: 'PATCH',
      body: { workStatus },
    });
    return res.data;
  },
  async reviewLeaveRequest(
    id: number,
    decision: 'APPROVED' | 'REJECTED',
    reviewNote?: string,
  ): Promise<unknown> {
    const res = await apiRequest<unknown>(`/staff/leave-requests/${id}/review`, {
      method: 'PATCH',
      body: { decision, ...(reviewNote ? { reviewNote } : {}) },
    });
    return res.data;
  },
  async assignStaffToOrder(payload: { serviceOrderId: number; staffId: number }): Promise<unknown> {
    const res = await apiRequest<unknown>('/staff/assignments', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  // Inventory
  async listInventory(
    page = 1,
    limit = 20,
  ): Promise<{ items: InventoryItemDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<InventoryItemDto[]>(`/inventory?page=${page}&limit=${limit}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async listLowStock(): Promise<InventoryItemDto[]> {
    const res = await apiRequest<InventoryItemDto[]>('/inventory/low-stock');
    return res.data;
  },
  async stockIn(payload: {
    sku: string;
    quantity: number;
    productId?: number;
    variantId?: number | null;
    note?: string;
  }): Promise<InventoryItemDto> {
    const res = await apiRequest<InventoryItemDto>('/inventory/stock-in', {
      method: 'POST',
      body: { ...payload, idempotencyKey: `adm-in-${payload.sku}-${Date.now()}` },
    });
    return res.data;
  },
  async updateMinimumStock(sku: string, minimumStockLevel: number): Promise<InventoryItemDto> {
    const res = await apiRequest<InventoryItemDto>(
      `/inventory/${encodeURIComponent(sku)}/minimum-stock`,
      {
        method: 'PATCH',
        body: { minimumStockLevel },
      },
    );
    return res.data;
  },
  async stockOut(payload: {
    sku: string;
    quantity: number;
    note?: string;
  }): Promise<InventoryItemDto> {
    const res = await apiRequest<InventoryItemDto>('/inventory/stock-out', {
      method: 'POST',
      body: { ...payload, idempotencyKey: `adm-out-${Date.now()}` },
    });
    return res.data;
  },
  async adjustInventory(payload: {
    sku: string;
    countedOnHandQty: number;
    reasonCode: 'CYCLE_COUNT' | 'DAMAGED' | 'EXPIRED' | 'INITIAL_LOAD' | 'CORRECTION';
    reasonNote: string;
  }): Promise<InventoryItemDto> {
    const res = await apiRequest<InventoryItemDto>('/inventory/adjustments', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
  async getStockHistory(sku: string): Promise<Array<Record<string, unknown>>> {
    const res = await apiRequest<Array<Record<string, unknown>>>(
      `/inventory/${encodeURIComponent(sku)}/history`,
    );
    return res.data;
  },

  // Payments
  async listPayments(page = 1, limit = 20): Promise<{ items: PaymentDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<PaymentDto[]>(`/payments/admin?page=${page}&limit=${limit}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page,
        limit,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },
  async confirmCashPayment(id: number): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>(`/payments/admin/${id}/confirm-cash`, {
      method: 'PATCH',
      body: {},
    });
    return res.data;
  },
  async confirmTransferPayment(id: number): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>(`/payments/admin/${id}/confirm-transfer`, {
      method: 'PATCH',
      body: {},
    });
    return res.data;
  },
  async rejectTransferPayment(id: number, reason: string): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>(`/payments/admin/${id}/reject-transfer`, {
      method: 'PATCH',
      body: { reason },
    });
    return res.data;
  },

  // Analytics (Backend-aggregated)
  async getOrderAnalytics(range: AnalyticsRange): Promise<OrderAnalyticsDto> {
    const res = await apiRequest<OrderAnalyticsDto>(`/orders/admin/analytics?range=${range}`);
    return res.data;
  },
  async getPaymentAnalytics(range: AnalyticsRange): Promise<PaymentAnalyticsDto> {
    const res = await apiRequest<PaymentAnalyticsDto>(`/payments/admin/analytics?range=${range}`);
    return res.data;
  },
};

export type AnalyticsRange = 'today' | '7d' | '30d' | 'month' | 'year';

export interface OrderAnalyticsDto {
  range: AnalyticsRange;
  serviceOrders: {
    total: number;
    awaitingAssignment: number;
    inProgress: number;
    completed: number;
    completionRate: number;
    byStatus: Record<string, number>;
    topServices: Array<{ serviceName: string; orderCount: number; revenue: string }>;
  };
  productOrders: {
    total: number;
    byStatus: Record<string, number>;
    topProducts: Array<{ productName: string; sku: string; quantitySold: number; revenue: string }>;
  };
  dailyOrders: Array<{ date: string; serviceCount: number; productCount: number }>;
}

export interface PaymentAnalyticsDto {
  range: AnalyticsRange;
  totalSuccessRevenue: number;
  serviceSuccessRevenue: number;
  productSuccessRevenue: number;
  totalRefundedAmount: number;
  pendingCount: number;
  successCount: number;
  failedCount: number;
  byStatus: Record<string, number>;
  byMethod: Array<{
    methodCode: string;
    count: number;
    successCount: number;
    successAmount: string;
  }>;
  dailyRevenue: Array<{
    date: string;
    serviceRevenue: number;
    productRevenue: number;
    totalRevenue: number;
  }>;
}
