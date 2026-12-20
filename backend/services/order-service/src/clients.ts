import type {
  ApiSuccessEnvelope,
  CatalogServiceDto,
  ProductDto,
  UserAddressDto,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';
import type { OrderServiceConfig } from './config.js';

export class OrderUpstreamClients {
  private readonly config: OrderServiceConfig;

  constructor(config: OrderServiceConfig) {
    this.config = config;
  }

  public async verifyCustomerAddress(
    authorizationHeader: string,
    addressId: number,
  ): Promise<UserAddressDto> {
    let response: globalThis.Response;
    try {
      response = await fetch(`${this.config.userServiceUrl}/api/v1/users/me/addresses`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: authorizationHeader,
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new AppHttpError(
        503,
        'USER_SERVICE_UNAVAILABLE',
        'User service is temporarily unavailable to verify customer address.',
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new AppHttpError(401, 'UNAUTHORIZED', 'Unable to verify customer authorization.');
    }

    if (!response.ok) {
      throw new AppHttpError(
        502,
        'USER_SERVICE_ERROR',
        'Failed to fetch customer addresses from User Service.',
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<UserAddressDto[]>;
    const addresses = Array.isArray(body?.data) ? body.data : [];
    const matched = addresses.find((addr) => addr.id === addressId);
    if (!matched) {
      throw new AppHttpError(
        404,
        'ADDRESS_NOT_FOUND',
        'Address not found or does not belong to the authenticated customer.',
      );
    }
    return matched;
  }

  public async fetchCatalogService(serviceId: number): Promise<CatalogServiceDto> {
    let response: globalThis.Response;
    try {
      response = await fetch(
        `${this.config.catalogServiceUrl}/api/v1/catalog/services/${serviceId}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new AppHttpError(
        503,
        'CATALOG_SERVICE_UNAVAILABLE',
        'Catalog service is temporarily unavailable.',
      );
    }

    if (response.status === 404) {
      throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Requested cleaning service was not found.');
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'CATALOG_SERVICE_ERROR',
        'Failed to retrieve service details from Catalog Service.',
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<CatalogServiceDto>;
    return body.data;
  }

  public async fetchProduct(productId: number): Promise<ProductDto> {
    let response: globalThis.Response;
    try {
      response = await fetch(`${this.config.productServiceUrl}/api/v1/products/${productId}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new AppHttpError(
        503,
        'PRODUCT_SERVICE_UNAVAILABLE',
        'Product service is temporarily unavailable.',
      );
    }

    if (response.status === 404) {
      throw new AppHttpError(404, 'PRODUCT_NOT_FOUND', `Product #${productId} was not found.`);
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'PRODUCT_SERVICE_ERROR',
        'Failed to retrieve product details from Product Service.',
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<ProductDto>;
    return body.data;
  }
}
