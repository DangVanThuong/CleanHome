import type {
  PaginationMeta,
  ProductCategoryDto,
  ProductDto,
  ProductVariantDto,
} from '@cleanhome/contracts';
import type { ProductRepository } from './repository.js';
import type {
  CreateProductCategoryInput,
  CreateProductInput,
  CreateVariantInput,
  ListProductCategoriesQuery,
  ListProductsQuery,
  UpdateProductCategoryInput,
  UpdateProductInput,
  UpdateVariantInput,
} from './validation.js';

export class ProductService {
  private readonly repository: ProductRepository;

  constructor(repository: ProductRepository) {
    this.repository = repository;
  }

  public listCategories(query: ListProductCategoriesQuery): Promise<ProductCategoryDto[]> {
    return this.repository.listCategories(query);
  }

  public getCategoryById(id: number, isAdmin: boolean): Promise<ProductCategoryDto> {
    return this.repository.getCategoryById(id, isAdmin);
  }

  public createCategory(input: CreateProductCategoryInput): Promise<ProductCategoryDto> {
    return this.repository.createCategory(input);
  }

  public updateCategory(
    id: number,
    patch: UpdateProductCategoryInput,
  ): Promise<ProductCategoryDto> {
    return this.repository.updateCategory(id, patch);
  }

  public deleteCategory(id: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.softDeleteCategory(id);
  }

  public listProducts(
    query: ListProductsQuery,
  ): Promise<{ items: ProductDto[]; meta: PaginationMeta }> {
    return this.repository.listProducts(query);
  }

  public getProductById(id: number, isAdmin: boolean): Promise<ProductDto> {
    return this.repository.getProductById(id, isAdmin);
  }

  public createProduct(input: CreateProductInput): Promise<ProductDto> {
    return this.repository.createProduct(input);
  }

  public updateProduct(id: number, patch: UpdateProductInput): Promise<ProductDto> {
    return this.repository.updateProduct(id, patch);
  }

  public deleteProduct(id: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.softDeleteProduct(id);
  }

  public createVariant(productId: number, input: CreateVariantInput): Promise<ProductVariantDto> {
    return this.repository.createVariant(productId, input);
  }

  public updateVariant(variantId: number, patch: UpdateVariantInput): Promise<ProductVariantDto> {
    return this.repository.updateVariant(variantId, patch);
  }

  public deleteVariant(variantId: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.softDeleteVariant(variantId);
  }
}
