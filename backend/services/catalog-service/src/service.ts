import type {
  CatalogCategoryDto,
  CatalogOptionDto,
  CatalogPackageDto,
  CatalogServiceDto,
  PaginationMeta,
} from '@cleanhome/contracts';
import type { CatalogRepository } from './repository.js';
import type {
  CreateCategoryInput,
  CreateOptionInput,
  CreatePackageInput,
  CreateServiceInput,
  ListCategoriesQuery,
  ListServicesQuery,
  UpdateCategoryInput,
  UpdateOptionInput,
  UpdatePackageInput,
  UpdateServiceInput,
} from './validation.js';

export class CatalogService {
  private readonly repository: CatalogRepository;

  constructor(repository: CatalogRepository) {
    this.repository = repository;
  }

  public listCategories(query: ListCategoriesQuery): Promise<CatalogCategoryDto[]> {
    return this.repository.listCategories(query);
  }

  public getCategoryById(id: number, isAdmin: boolean): Promise<CatalogCategoryDto> {
    return this.repository.getCategoryById(id, isAdmin);
  }

  public createCategory(input: CreateCategoryInput): Promise<CatalogCategoryDto> {
    return this.repository.createCategory(input);
  }

  public updateCategory(id: number, patch: UpdateCategoryInput): Promise<CatalogCategoryDto> {
    return this.repository.updateCategory(id, patch);
  }

  public deleteCategory(id: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.softDeleteCategory(id);
  }

  public listServices(
    query: ListServicesQuery,
  ): Promise<{ items: CatalogServiceDto[]; meta: PaginationMeta }> {
    return this.repository.listServices(query);
  }

  public getServiceById(id: number, isAdmin: boolean): Promise<CatalogServiceDto> {
    return this.repository.getServiceById(id, isAdmin);
  }

  public createService(input: CreateServiceInput): Promise<CatalogServiceDto> {
    return this.repository.createService(input);
  }

  public updateService(id: number, patch: UpdateServiceInput): Promise<CatalogServiceDto> {
    return this.repository.updateService(id, patch);
  }

  public deleteService(id: number): Promise<{ deleted: boolean; id: number }> {
    return this.repository.softDeleteService(id);
  }

  public createPackage(serviceId: number, input: CreatePackageInput): Promise<CatalogPackageDto> {
    return this.repository.createPackage(serviceId, input);
  }

  public updatePackage(packageId: number, patch: UpdatePackageInput): Promise<CatalogPackageDto> {
    return this.repository.updatePackage(packageId, patch);
  }

  public createOption(serviceId: number, input: CreateOptionInput): Promise<CatalogOptionDto> {
    return this.repository.createOption(serviceId, input);
  }

  public updateOption(optionId: number, patch: UpdateOptionInput): Promise<CatalogOptionDto> {
    return this.repository.updateOption(optionId, patch);
  }
}
