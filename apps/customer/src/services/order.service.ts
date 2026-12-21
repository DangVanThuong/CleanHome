import type {
  PaginationMeta,
  PaymentMethodCode,
  ProductOrderDto,
  ProductOrderStatus,
  ServiceOrderDto,
  ServiceOrderStatus,
} from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export interface CreateProductOrderItemPayload {
  productId: number;
  variantId?: number | null;
  quantity: number;
}

export interface CreateProductOrderPayload {
  addressId: number;
  items: CreateProductOrderItemPayload[];
  paymentMethod?: PaymentMethodCode;
  customerNote?: string | null;
}

export interface CreateServiceOrderPayload {
  serviceId: number;
  packageId?: number | null;
  optionIds?: number[];
  addressId: number;
  quantity?: number;
  scheduledDate: string;
  timeSlot: string;
  paymentMethod?: PaymentMethodCode;
  customerNote?: string | null;
}

export const orderService = {
  async createServiceOrder(
    payload: CreateServiceOrderPayload,
    idempotencyKey: string,
  ): Promise<ServiceOrderDto> {
    const res = await apiRequest<ServiceOrderDto>('/orders/services', {
      method: 'POST',
      body: payload,
      idempotencyKey,
    });
    return res.data;
  },

  async listMyServiceOrders(params: {
    page?: number;
    limit?: number;
    status?: ServiceOrderStatus;
  }): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);

    const qs = query.toString();
    const res = await apiRequest<ServiceOrderDto[]>(`/orders/services${qs ? `?${qs}` : ''}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 10,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },

  async getMyServiceOrder(id: number): Promise<ServiceOrderDto> {
    const res = await apiRequest<ServiceOrderDto>(`/orders/services/${id}`);
    return res.data;
  },

  async cancelMyServiceOrder(id: number, reason?: string): Promise<ServiceOrderDto> {
    const res = await apiRequest<ServiceOrderDto>(`/orders/services/${id}/cancel`, {
      method: 'PATCH',
      body: reason ? { reason } : {},
    });
    return res.data;
  },

  async createProductOrder(
    payload: CreateProductOrderPayload,
    idempotencyKey: string,
  ): Promise<ProductOrderDto> {
    const res = await apiRequest<ProductOrderDto>('/orders/products', {
      method: 'POST',
      body: payload,
      idempotencyKey,
    });
    return res.data;
  },

  async listMyProductOrders(params: {
    page?: number;
    limit?: number;
    status?: ProductOrderStatus;
  }): Promise<{ items: ProductOrderDto[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);

    const qs = query.toString();
    const res = await apiRequest<ProductOrderDto[]>(`/orders/products${qs ? `?${qs}` : ''}`);
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 10,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },

  async getMyProductOrder(id: number): Promise<ProductOrderDto> {
    const res = await apiRequest<ProductOrderDto>(`/orders/products/${id}`);
    return res.data;
  },

  async cancelMyProductOrder(id: number, reason?: string): Promise<ProductOrderDto> {
    const res = await apiRequest<ProductOrderDto>(`/orders/products/${id}/cancel`, {
      method: 'PATCH',
      body: reason ? { reason } : {},
    });
    return res.data;
  },
};
