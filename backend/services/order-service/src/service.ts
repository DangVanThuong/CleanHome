import type {
  AuthenticatedPrincipal,
  PaginationMeta,
  ProductOrderDto,
  ProductOrderStatus,
  ServiceOrderDto,
  ServiceOrderStatus,
} from '@cleanhome/contracts';
import { AppHttpError } from '@cleanhome/shared';
import type { OrderUpstreamClients } from './clients.js';
import type { OrderInventoryClient } from './inventory-client.js';
import type { OrderRepository } from './repository.js';
import type {
  CreateProductOrderInput,
  CreateServiceOrderInput,
  ListOrdersQuery,
} from './validation.js';

export class OrderService {
  private readonly repository: OrderRepository;
  private readonly clients: OrderUpstreamClients;
  private readonly inventoryClient?: OrderInventoryClient;

  constructor(
    repository: OrderRepository,
    clients: OrderUpstreamClients,
    inventoryClient?: OrderInventoryClient,
  ) {
    this.repository = repository;
    this.clients = clients;
    this.inventoryClient = inventoryClient;
  }

  public async createServiceOrder(
    principal: AuthenticatedPrincipal,
    authorizationHeader: string,
    idempotencyKey: string,
    input: CreateServiceOrderInput,
  ): Promise<{ order: ServiceOrderDto; created: boolean }> {
    const existing = await this.repository.findServiceOrderByIdempotencyKey(
      principal.userId,
      idempotencyKey,
    );
    if (existing) {
      return { order: existing, created: false };
    }

    const [address, catalogService] = await Promise.all([
      this.clients.verifyCustomerAddress(authorizationHeader, input.addressId),
      this.clients.fetchCatalogService(input.serviceId),
    ]);

    if (catalogService.status !== 'ACTIVE') {
      throw new AppHttpError(400, 'SERVICE_INACTIVE', 'Selected cleaning service is not active.');
    }

    const minQty = Number(catalogService.minQuantity);
    const maxQty = catalogService.maxQuantity === null ? null : Number(catalogService.maxQuantity);
    if (input.quantity < minQty || (maxQty !== null && input.quantity > maxQty)) {
      throw new AppHttpError(
        400,
        'VALIDATION_ERROR',
        `quantity must be between ${minQty} and ${maxQty ?? 'unlimited'}.`,
      );
    }

    let baseUnitPrice = Number(catalogService.basePrice);
    let baseDuration = catalogService.baseDurationMinutes;
    let selectedPackageName: string | null = null;
    let selectedOptionId: number | null = null;

    if (input.packageId !== null) {
      const pkg = (catalogService.packages ?? []).find((p) => p.id === input.packageId);
      if (!pkg || !pkg.isActive) {
        throw new AppHttpError(
          400,
          'INVALID_SERVICE_PACKAGE',
          'Selected service package is not available.',
        );
      }
      baseUnitPrice = Number(pkg.price);
      baseDuration = pkg.durationMinutes;
      selectedPackageName = pkg.name;
      selectedOptionId = pkg.id;
    }

    const primaryLineTotal = Number((baseUnitPrice * input.quantity).toFixed(2));
    const primaryDuration = Math.max(1, Math.round(baseDuration * input.quantity));

    const items = [
      {
        serviceId: catalogService.id,
        serviceOptionId: selectedOptionId,
        serviceCodeSnapshot: catalogService.code,
        serviceNameSnapshot: catalogService.name,
        optionNameSnapshot: selectedPackageName,
        unitLabelSnapshot: catalogService.unitLabel,
        quantity: input.quantity.toFixed(2),
        unitPrice: baseUnitPrice.toFixed(2),
        lineTotal: primaryLineTotal.toFixed(2),
        durationMinutesSnapshot: primaryDuration,
      },
    ];

    let totalDurationMinutes = primaryDuration;
    let subtotal = primaryLineTotal;

    for (const optionId of input.optionIds) {
      const opt = (catalogService.options ?? []).find((o) => o.id === optionId);
      if (!opt || !opt.isActive) {
        throw new AppHttpError(
          400,
          'INVALID_SERVICE_OPTION',
          `Selected option #${optionId} is not available.`,
        );
      }
      const optPrice = Number(opt.price);
      const optDuration = Math.max(1, opt.durationMinutes);
      items.push({
        serviceId: catalogService.id,
        serviceOptionId: opt.id,
        serviceCodeSnapshot: catalogService.code,
        serviceNameSnapshot: catalogService.name,
        optionNameSnapshot: opt.name,
        unitLabelSnapshot: 'tùy chọn',
        quantity: '1.00',
        unitPrice: optPrice.toFixed(2),
        lineTotal: optPrice.toFixed(2),
        durationMinutesSnapshot: optDuration,
      });
      subtotal = Number((subtotal + optPrice).toFixed(2));
      totalDurationMinutes += opt.durationMinutes;
    }

    const scheduledEndAt = new Date(
      input.scheduledStartAt.getTime() + totalDurationMinutes * 60_000,
    );

    return this.repository.createServiceOrder({
      customerId: principal.userId,
      idempotencyKey,
      scheduledStartAt: input.scheduledStartAt,
      scheduledEndAt,
      estimatedDurationMinutes: totalDurationMinutes,
      requiredStaffCount: catalogService.requiredStaffCount,
      subtotalAmount: subtotal.toFixed(2),
      discountAmount: '0.00',
      totalAmount: subtotal.toFixed(2),
      currency: catalogService.currency,
      paymentMethod: input.paymentMethod,
      customerNote: input.customerNote,
      items,
      address: {
        sourceAddressId: address.id,
        contactName: address.recipientName,
        contactPhone: address.phone,
        provinceName: address.province,
        districtName: address.district,
        wardName: address.ward,
        streetAddress: address.streetAddress,
        fullAddress: address.fullAddress,
      },
    });
  }

  public listMyServiceOrders(
    principal: AuthenticatedPrincipal,
    query: ListOrdersQuery<ServiceOrderStatus>,
  ): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    return this.repository.listServiceOrders(query, { customerId: principal.userId });
  }

  public getMyServiceOrder(
    principal: AuthenticatedPrincipal,
    orderId: number,
  ): Promise<ServiceOrderDto> {
    return this.repository.getServiceOrderById(orderId, principal.userId);
  }

  public cancelMyServiceOrder(
    principal: AuthenticatedPrincipal,
    orderId: number,
    reason: string | null,
  ): Promise<ServiceOrderDto> {
    return this.repository.cancelServiceOrder(orderId, principal.userId, reason);
  }

  public listAllServiceOrdersForAdmin(
    query: ListOrdersQuery<ServiceOrderStatus>,
  ): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    return this.repository.listServiceOrders(query);
  }

  public updateServiceOrderStatusByAdmin(
    principal: AuthenticatedPrincipal,
    orderId: number,
    status: ServiceOrderStatus,
    reason: string | null,
  ): Promise<ServiceOrderDto> {
    return this.repository.updateServiceOrderStatusByAdmin(
      orderId,
      status,
      principal.userId,
      reason,
    );
  }

  public listAssignedServiceOrdersForStaff(
    principal: AuthenticatedPrincipal,
    query: ListOrdersQuery<ServiceOrderStatus>,
  ): Promise<{ items: ServiceOrderDto[]; meta: PaginationMeta }> {
    return this.repository.listServiceOrders(query, { staffId: principal.userId });
  }

  // ---------------------------------------------------------------------------
  // Product Orders
  // ---------------------------------------------------------------------------

  public async createProductOrder(
    principal: AuthenticatedPrincipal,
    authorizationHeader: string,
    idempotencyKey: string,
    input: CreateProductOrderInput,
  ): Promise<{ order: ProductOrderDto; created: boolean }> {
    const existing = await this.repository.findProductOrderByIdempotencyKey(
      principal.userId,
      idempotencyKey,
    );
    if (existing) {
      return { order: existing, created: false };
    }

    const address = await this.clients.verifyCustomerAddress(authorizationHeader, input.addressId);

    const uniqueProductIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await Promise.all(
      uniqueProductIds.map((pid) => this.clients.fetchProduct(pid)),
    );
    const productMap = new Map(products.map((p) => [p.id, p]));

    const itemMap = new Map<
      string,
      {
        productId: number;
        variantId: number | null;
        skuSnapshot: string;
        productNameSnapshot: string;
        variantNameSnapshot: string | null;
        unitLabelSnapshot: string;
        quantity: number;
        unitPrice: number;
      }
    >();

    let currency = 'VND';

    for (const reqItem of input.items) {
      const product = productMap.get(reqItem.productId)!;
      if (product.status !== 'ACTIVE') {
        throw new AppHttpError(
          400,
          'PRODUCT_INACTIVE',
          `Product "${product.name}" is no longer active.`,
        );
      }
      currency = product.currency;

      let variantId: number | null = null;
      let skuSnapshot = product.sku;
      let variantNameSnapshot: string | null = null;
      let unitPrice = Number(product.basePrice);

      if (reqItem.variantId !== null) {
        const variant = (product.variants ?? []).find((v) => v.id === reqItem.variantId);
        if (!variant || variant.status !== 'ACTIVE') {
          throw new AppHttpError(
            400,
            'INVALID_PRODUCT_VARIANT',
            `Selected variant #${reqItem.variantId} is not available.`,
          );
        }
        variantId = variant.id;
        skuSnapshot = variant.sku;
        variantNameSnapshot = variant.variantName;
        unitPrice = Number(variant.price);
      } else if ((product.variants ?? []).length > 0) {
        const defaultVariant =
          product.variants!.find((v) => v.isDefault && v.status === 'ACTIVE') ??
          product.variants!.find((v) => v.status === 'ACTIVE');
        if (defaultVariant) {
          variantId = defaultVariant.id;
          skuSnapshot = defaultVariant.sku;
          variantNameSnapshot = defaultVariant.variantName;
          unitPrice = Number(defaultVariant.price);
        }
      }

      const existingItem = itemMap.get(skuSnapshot);
      if (existingItem) {
        existingItem.quantity += reqItem.quantity;
      } else {
        itemMap.set(skuSnapshot, {
          productId: product.id,
          variantId,
          skuSnapshot,
          productNameSnapshot: product.name,
          variantNameSnapshot,
          unitLabelSnapshot: product.unitLabel,
          quantity: reqItem.quantity,
          unitPrice,
        });
      }
    }

    let subtotal = 0;
    const orderItems = [...itemMap.values()].map((item) => {
      const lineTotal = Number((item.unitPrice * item.quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      return {
        productId: item.productId,
        variantId: item.variantId,
        skuSnapshot: item.skuSnapshot,
        productNameSnapshot: item.productNameSnapshot,
        variantNameSnapshot: item.variantNameSnapshot,
        unitLabelSnapshot: item.unitLabelSnapshot,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2),
        lineTotal: lineTotal.toFixed(2),
      };
    });

    const acquiredReservations: Array<{
      reservationId: number;
      reservationCode: string;
      sku: string;
      quantity: number;
      status: 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED';
      idempotencyKey: string;
    }> = [];

    if (this.inventoryClient?.isEnabled()) {
      const tempOrderId = Date.now();
      try {
        for (const item of orderItems) {
          const resvIdemKey = `${idempotencyKey}:${item.skuSnapshot}`.slice(0, 80);
          const reserved = await this.inventoryClient.reserveStock({
            sku: item.skuSnapshot,
            quantity: item.quantity,
            productOrderId: tempOrderId,
            productOrderCode: `PDO-PRE-${tempOrderId}`.slice(0, 32),
            customerId: principal.userId,
            idempotencyKey: resvIdemKey,
          });
          acquiredReservations.push({
            reservationId: reserved.id,
            reservationCode: reserved.reservationCode,
            sku: reserved.sku,
            quantity: reserved.quantity,
            status: reserved.status,
            idempotencyKey: resvIdemKey,
          });
        }
      } catch (err) {
        await this.compensateReservations(acquiredReservations, null, 'Reservation saga failed');
        throw err;
      }
    }

    try {
      return await this.repository.createProductOrder({
        customerId: principal.userId,
        idempotencyKey,
        subtotalAmount: subtotal.toFixed(2),
        shippingFee: '0.00',
        discountAmount: '0.00',
        totalAmount: subtotal.toFixed(2),
        currency,
        paymentMethod: input.paymentMethod,
        customerNote: input.customerNote,
        items: orderItems,
        address: {
          sourceAddressId: address.id,
          recipientName: address.recipientName,
          recipientPhone: address.phone,
          provinceName: address.province,
          districtName: address.district,
          wardName: address.ward,
          streetAddress: address.streetAddress,
          fullAddress: address.fullAddress,
          deliveryNote: address.note,
        },
        reservations: acquiredReservations,
      });
    } catch (err) {
      await this.compensateReservations(
        acquiredReservations,
        null,
        'Order persistence failed after reservation',
      );
      throw err;
    }
  }

  private async compensateReservations(
    reservations: Array<{ reservationId: number }>,
    productOrderId: number | null,
    reason: string,
  ): Promise<void> {
    if (!this.inventoryClient?.isEnabled() || reservations.length === 0) return;

    for (const resv of reservations) {
      try {
        await this.inventoryClient.releaseReservation(resv.reservationId, reason);
        await this.repository.updateProductOrderReservationStatus(resv.reservationId, 'RELEASED');
      } catch (releaseErr) {
        const msg = releaseErr instanceof Error ? releaseErr.message : String(releaseErr);
        await this.repository.recordIntegrationTask({
          taskType: 'RELEASE_RESERVATION',
          productOrderId,
          reservationId: resv.reservationId,
          reason,
          lastError: msg,
        });
      }
    }
  }

  public async reconcilePendingIntegrationTasks(): Promise<{
    processed: number;
    completed: number;
    failed: number;
  }> {
    if (!this.inventoryClient?.isEnabled()) {
      return { processed: 0, completed: 0, failed: 0 };
    }
    const tasks = await this.repository.listPendingIntegrationTasks();
    let completed = 0;
    let failed = 0;

    for (const task of tasks) {
      if (task.taskType !== 'RELEASE_RESERVATION') continue;
      try {
        await this.inventoryClient.releaseReservation(task.reservationId, task.reason);
        await this.repository.updateProductOrderReservationStatus(task.reservationId, 'RELEASED');
        await this.repository.markIntegrationTaskResult(task.id, 'COMPLETED', null);
        completed += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await this.repository.markIntegrationTaskResult(task.id, 'PENDING', msg);
        failed += 1;
      }
    }
    return { processed: tasks.length, completed, failed };
  }

  public listMyProductOrders(
    principal: AuthenticatedPrincipal,
    query: ListOrdersQuery<ProductOrderStatus>,
  ): Promise<{ items: ProductOrderDto[]; meta: PaginationMeta }> {
    return this.repository.listProductOrders(query, principal.userId);
  }

  public getMyProductOrder(
    principal: AuthenticatedPrincipal,
    orderId: number,
  ): Promise<ProductOrderDto> {
    return this.repository.getProductOrderById(orderId, principal.userId);
  }

  public async cancelMyProductOrder(
    principal: AuthenticatedPrincipal,
    orderId: number,
    reason: string | null,
  ): Promise<ProductOrderDto> {
    if (this.inventoryClient?.isEnabled()) {
      const links = await this.repository.getProductOrderReservations(orderId);
      const existing = await this.repository.getProductOrderById(orderId, principal.userId);
      if (existing.orderStatus === 'PENDING' || existing.orderStatus === 'CONFIRMED') {
        for (const link of links) {
          if (link.status === 'COMMITTED') {
            throw new AppHttpError(
              409,
              'INVALID_RESERVATION_STATE',
              'Cannot cancel order with already COMMITTED inventory reservation.',
            );
          }
          if (link.status === 'RESERVED') {
            try {
              await this.inventoryClient.releaseReservation(
                link.reservationId,
                reason ?? 'Cancelled by customer',
              );
              await this.repository.updateProductOrderReservationStatus(
                link.reservationId,
                'RELEASED',
              );
            } catch (err) {
              if (err instanceof AppHttpError && err.code === 'INVALID_RESERVATION_STATE') {
                throw err;
              }
              const msg = err instanceof Error ? err.message : String(err);
              await this.repository.recordIntegrationTask({
                taskType: 'RELEASE_RESERVATION',
                productOrderId: orderId,
                reservationId: link.reservationId,
                reason: reason ?? 'Cancelled by customer',
                lastError: msg,
              });
            }
          }
        }
      }
    }
    return this.repository.cancelProductOrder(orderId, principal.userId, reason);
  }

  public listAllProductOrdersForAdmin(
    query: ListOrdersQuery<ProductOrderStatus>,
  ): Promise<{ items: ProductOrderDto[]; meta: PaginationMeta }> {
    return this.repository.listProductOrders(query);
  }

  public async updateProductOrderStatusByAdmin(
    principal: AuthenticatedPrincipal,
    orderId: number,
    status: ProductOrderStatus,
    reason: string | null,
  ): Promise<ProductOrderDto> {
    if (this.inventoryClient?.isEnabled()) {
      const links = await this.repository.getProductOrderReservations(orderId);
      if (status === 'CONFIRMED') {
        for (const link of links) {
          if (link.status === 'RESERVED') {
            await this.inventoryClient.commitReservation(link.reservationId);
            await this.repository.updateProductOrderReservationStatus(
              link.reservationId,
              'COMMITTED',
            );
          } else if (link.status === 'EXPIRED' || link.status === 'RELEASED') {
            throw new AppHttpError(
              409,
              'INVALID_RESERVATION_STATE',
              `Cannot confirm order because reservation #${link.reservationId} is "${link.status}".`,
            );
          }
        }
      } else if (status === 'CANCELLED') {
        for (const link of links) {
          if (link.status === 'COMMITTED') {
            throw new AppHttpError(
              409,
              'INVALID_RESERVATION_STATE',
              'Cannot cancel order with already COMMITTED inventory reservation.',
            );
          }
          if (link.status === 'RESERVED') {
            await this.inventoryClient.releaseReservation(
              link.reservationId,
              reason ?? 'Cancelled by ADMIN',
            );
            await this.repository.updateProductOrderReservationStatus(
              link.reservationId,
              'RELEASED',
            );
          }
        }
      }
    }
    return this.repository.updateProductOrderStatusByAdmin(
      orderId,
      status,
      principal.userId,
      reason,
    );
  }
  public syncOrderPaymentStatus(
    orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER',
    orderId: number,
    paymentStatus: 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED',
  ): Promise<void> {
    return this.repository.updateOrderPaymentStatus(orderType, orderId, paymentStatus);
  }

  public async getAdminAnalytics(range: 'today' | '7d' | '30d' | 'month' | 'year') {
    const now = new Date();
    let start: Date;
    if (range === 'today') {
      start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0),
      );
    } else if (range === '7d') {
      start = new Date(now.getTime() - 7 * 86_400_000);
    } else if (range === 'month') {
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
    } else if (range === 'year') {
      start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0));
    } else {
      start = new Date(now.getTime() - 30 * 86_400_000);
    }
    const analytics = await this.repository.getAdminAnalytics(start);
    return { range, ...analytics };
  }
}
