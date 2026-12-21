import type {
  CatalogCategoryDto,
  CatalogServiceDto,
  PaginationMeta,
  PaymentDto,
  ProductCategoryDto,
  ProductDto,
  ProductOrderDto,
  ServiceOrderDto,
  StaffProfileDto,
  UserProfileDto,
} from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export interface InventoryItemDto {
  id: number;
  sku: string;
  productId: number;
  variantId: number | null;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  minimumStockLevel: number;
  updatedAt: string;
}

export const adminService = {
  // Users
  async getUserById(id: number): Promise<UserProfileDto> {
    const res = await apiRequest<UserProfileDto>(`/users/${id}`);
    return res.data;
  },

  // Catalog
  async listServiceCategories(): Promise<CatalogCategoryDto[]> {
    const res = await apiRequest<CatalogCategoryDto[]>('/catalog/categories');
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

  // Products
  async listProductCategories(): Promise<ProductCategoryDto[]> {
    const res = await apiRequest<ProductCategoryDto[]>('/products/categories');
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
  async listProducts(page = 1, limit = 20): Promise<{ items: ProductDto[]; meta: PaginationMeta }> {
    const res = await apiRequest<ProductDto[]>(`/products?page=${page}&limit=${limit}`);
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
  async adjustInventory(payload: {
    sku: string;
    delta: number;
    reason: string;
  }): Promise<InventoryItemDto> {
    const res = await apiRequest<InventoryItemDto>('/inventory/adjustments', {
      method: 'POST',
      body: payload,
    });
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
};
