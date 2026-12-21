import type { PaginationMeta, ProductCategoryDto, ProductDto } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export const productService = {
  async listCategories(): Promise<ProductCategoryDto[]> {
    const res = await apiRequest<ProductCategoryDto[]>('/products/categories', {
      skipAuth: true,
    });
    return res.data;
  },

  async listProducts(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: number;
  }): Promise<{ items: ProductDto[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search) query.set('search', params.search);
    if (params.categoryId) query.set('categoryId', String(params.categoryId));

    const qs = query.toString();
    const res = await apiRequest<ProductDto[]>(`/products${qs ? `?${qs}` : ''}`, {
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

  async getProductById(id: number): Promise<ProductDto> {
    const res = await apiRequest<ProductDto>(`/products/${id}`, {
      skipAuth: true,
    });
    return res.data;
  },
};
