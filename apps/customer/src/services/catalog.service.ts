import type { CatalogCategoryDto, CatalogServiceDto, PaginationMeta } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export const catalogService = {
  async listCategories(): Promise<CatalogCategoryDto[]> {
    const res = await apiRequest<CatalogCategoryDto[]>('/catalog/categories', {
      skipAuth: true,
    });
    return res.data;
  },

  async listServices(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: number;
  }): Promise<{ items: CatalogServiceDto[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search) query.set('search', params.search);
    if (params.categoryId) query.set('categoryId', String(params.categoryId));

    const qs = query.toString();
    const res = await apiRequest<CatalogServiceDto[]>(`/catalog/services${qs ? `?${qs}` : ''}`, {
      skipAuth: true,
    });
    return {
      items: res.data,
      meta: (res.meta as unknown as PaginationMeta) ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 12,
        total: res.data.length,
        totalPages: 1,
      },
    };
  },

  async getServiceById(id: number): Promise<CatalogServiceDto> {
    const res = await apiRequest<CatalogServiceDto>(`/catalog/services/${id}`, {
      skipAuth: true,
    });
    return res.data;
  },
};
