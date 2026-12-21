import type {
  CatalogCategoryDto,
  CatalogCategoryStatus,
  CatalogOptionDto,
  CatalogOptionType,
  CatalogPackageDto,
  CatalogPriceHistoryDto,
  CatalogServiceDto,
  CatalogServiceImageDto,
  CatalogServiceStatus,
  PaginationMeta,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type {
  CreateCategoryInput,
  CreateOptionInput,
  CreatePackageInput,
  CreateServiceInput,
  ListCategoriesQuery,
  ListServicesQuery,
  ServiceImageInput,
  UpdateCategoryInput,
  UpdateOptionInput,
  UpdatePackageInput,
  UpdateServiceInput,
} from './validation.js';

interface CategoryRow extends RowDataPacket {
  id: number;
  parent_id: number | null;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  status: CatalogCategoryStatus;
  created_at: Date;
  updated_at: Date;
}

interface ServiceRow extends RowDataPacket {
  id: number;
  category_id: number;
  category_name: string;
  code: string;
  slug: string;
  name: string;
  short_description: string | null;
  description: string | null;
  unit_label: string;
  base_price: string;
  currency: string;
  base_duration_minutes: number;
  min_quantity: string;
  max_quantity: string | null;
  required_staff_count: number;
  status: CatalogServiceStatus;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

interface ServiceImageRow extends RowDataPacket {
  id: number;
  service_id: number;
  image_url: string;
  alt_text: string | null;
  is_primary: number;
  sort_order: number;
}

interface ServiceOptionRow extends RowDataPacket {
  id: number;
  service_id: number;
  code: string;
  name: string;
  description: string | null;
  option_type: CatalogOptionType;
  price_delta: string;
  duration_delta_minutes: number;
  is_required: number;
  is_active: number;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
  active_price: string | null;
  active_currency: string | null;
  service_base_price: string;
  service_base_duration: number;
  service_currency: string;
}

interface ServicePriceRow extends RowDataPacket {
  id: number;
  service_id: number;
  service_option_id: number | null;
  price_name: string;
  unit_price: string;
  currency: string;
  effective_from: Date;
  effective_to: Date | null;
  is_active: number;
}

function getMysqlErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
}

function toFixedDecimal(value: string | number): string {
  return Number(value).toFixed(2);
}

export class CatalogRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapCategory(row: CategoryRow): CatalogCategoryDto {
    return {
      id: Number(row.id),
      parentId: row.parent_id === null ? null : Number(row.parent_id),
      code: String(row.code),
      slug: String(row.slug),
      name: String(row.name),
      description: row.description === null ? null : String(row.description),
      imageUrl: row.image_url === null ? null : String(row.image_url),
      sortOrder: Number(row.sort_order),
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapImage(row: ServiceImageRow): CatalogServiceImageDto {
    return {
      id: Number(row.id),
      imageUrl: String(row.image_url),
      altText: row.alt_text === null ? null : String(row.alt_text),
      isPrimary: Number(row.is_primary) === 1,
      sortOrder: Number(row.sort_order),
    };
  }

  private mapService(row: ServiceRow, images: CatalogServiceImageDto[] = []): CatalogServiceDto {
    return {
      id: Number(row.id),
      categoryId: Number(row.category_id),
      categoryName: row.category_name ? String(row.category_name) : undefined,
      code: String(row.code),
      slug: String(row.slug),
      name: String(row.name),
      shortDescription: row.short_description === null ? null : String(row.short_description),
      description: row.description === null ? null : String(row.description),
      unitLabel: String(row.unit_label),
      basePrice: toFixedDecimal(row.base_price),
      currency: String(row.currency),
      baseDurationMinutes: Number(row.base_duration_minutes),
      minQuantity: toFixedDecimal(row.min_quantity),
      maxQuantity: row.max_quantity === null ? null : toFixedDecimal(row.max_quantity),
      requiredStaffCount: Number(row.required_staff_count),
      status: row.status,
      sortOrder: Number(row.sort_order),
      images,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapPackage(row: ServiceOptionRow): CatalogPackageDto {
    const basePrice = Number(row.service_base_price);
    const computedPrice =
      row.active_price !== null
        ? Number(row.active_price)
        : Math.max(0, basePrice + Number(row.price_delta));
    const computedDuration = Math.max(
      1,
      Number(row.service_base_duration) + Number(row.duration_delta_minutes),
    );

    return {
      id: Number(row.id),
      serviceId: Number(row.service_id),
      code: String(row.code),
      name: String(row.name),
      description: row.description === null ? null : String(row.description),
      price: computedPrice.toFixed(2),
      currency: String(row.active_currency ?? row.service_currency ?? 'VND'),
      durationMinutes: computedDuration,
      priceDelta: toFixedDecimal(row.price_delta),
      durationDeltaMinutes: Number(row.duration_delta_minutes),
      isRequired: Number(row.is_required) === 1,
      isActive: Number(row.is_active) === 1,
      sortOrder: Number(row.sort_order),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapOption(row: ServiceOptionRow): CatalogOptionDto {
    const computedPrice =
      row.active_price !== null ? Number(row.active_price) : Math.max(0, Number(row.price_delta));

    return {
      id: Number(row.id),
      serviceId: Number(row.service_id),
      code: String(row.code),
      name: String(row.name),
      description: row.description === null ? null : String(row.description),
      optionType: row.option_type === 'PROPERTY_SIZE' ? 'PROPERTY_SIZE' : 'ADDON',
      price: computedPrice.toFixed(2),
      currency: String(row.active_currency ?? row.service_currency ?? 'VND'),
      durationMinutes: Math.max(0, Number(row.duration_delta_minutes)),
      isRequired: Number(row.is_required) === 1,
      isActive: Number(row.is_active) === 1,
      sortOrder: Number(row.sort_order),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapPriceHistory(row: ServicePriceRow): CatalogPriceHistoryDto {
    return {
      id: Number(row.id),
      serviceId: Number(row.service_id),
      serviceOptionId: row.service_option_id === null ? null : Number(row.service_option_id),
      priceName: String(row.price_name),
      unitPrice: toFixedDecimal(row.unit_price),
      currency: String(row.currency),
      effectiveFrom: new Date(row.effective_from).toISOString(),
      effectiveTo: row.effective_to === null ? null : new Date(row.effective_to).toISOString(),
      isActive: Number(row.is_active) === 1,
    };
  }

  private buildCategoryTree(items: CatalogCategoryDto[]): CatalogCategoryDto[] {
    const nodeMap = new Map<number, CatalogCategoryDto>();
    const roots: CatalogCategoryDto[] = [];

    for (const item of items) {
      nodeMap.set(item.id, { ...item, children: [] });
    }
    for (const node of nodeMap.values()) {
      if (node.parentId !== null && nodeMap.has(node.parentId)) {
        nodeMap.get(node.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  private async ensureCategoryExists(
    conn: PoolConnection,
    categoryId: number,
  ): Promise<CategoryRow> {
    const [rows] = await conn.execute<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM service_categories
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [categoryId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Service category not found.');
    }
    return rows[0];
  }

  private async assertNoCategoryCycle(
    conn: PoolConnection,
    categoryId: number,
    proposedParentId: number,
  ): Promise<void> {
    if (categoryId === proposedParentId) {
      throw new AppHttpError(
        400,
        'INVALID_CATEGORY_PARENT',
        'A category cannot be its own parent.',
      );
    }

    let cursor: number | null = proposedParentId;
    const visited = new Set<number>([categoryId]);

    while (cursor !== null) {
      if (visited.has(cursor)) {
        throw new AppHttpError(
          400,
          'INVALID_CATEGORY_PARENT',
          'Category hierarchy cycle detected.',
        );
      }
      visited.add(cursor);

      const queryResult: [RowDataPacket[], unknown] = await conn.execute<RowDataPacket[]>(
        'SELECT parent_id FROM service_categories WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [cursor],
      );
      const rows = queryResult[0];
      if (rows.length === 0) {
        throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Parent category not found.');
      }
      cursor = rows[0].parent_id === null ? null : Number(rows[0].parent_id);
    }
  }

  private async replaceServiceImages(
    conn: PoolConnection,
    serviceId: number,
    images: ServiceImageInput[],
  ): Promise<void> {
    await conn.execute('DELETE FROM service_images WHERE service_id = ?', [serviceId]);
    if (images.length === 0) return;

    let hasPrimary = images.some((img) => img.isPrimary);
    for (let idx = 0; idx < images.length; idx += 1) {
      const img = images[idx];
      const isPrimary = img.isPrimary || (!hasPrimary && idx === 0);
      if (isPrimary) hasPrimary = true;
      await conn.execute(
        `INSERT INTO service_images (service_id, image_url, alt_text, is_primary, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [serviceId, img.imageUrl, img.altText, isPrimary ? 1 : 0, img.sortOrder],
      );
    }
  }

  /**
   * Appends a new immutable price record in `service_prices` and expires the
   * previous active record so historical prices are NEVER overwritten.
   */
  private async appendPriceVersion(
    conn: PoolConnection,
    params: {
      serviceId: number;
      serviceOptionId: number | null;
      priceName: string;
      unitPrice: string;
      currency: string;
      minQty?: string;
    },
  ): Promise<void> {
    if (params.serviceOptionId === null) {
      await conn.execute(
        `UPDATE service_prices
         SET is_active = 0, effective_to = UTC_TIMESTAMP(3)
         WHERE service_id = ? AND service_option_id IS NULL AND is_active = 1`,
        [params.serviceId],
      );
    } else {
      await conn.execute(
        `UPDATE service_prices
         SET is_active = 0, effective_to = UTC_TIMESTAMP(3)
         WHERE service_id = ? AND service_option_id = ? AND is_active = 1`,
        [params.serviceId, params.serviceOptionId],
      );
    }

    await conn.execute(
      `INSERT INTO service_prices (
         service_id, service_option_id, price_name, unit_price, currency,
         min_qty, effective_from, effective_to, is_active
       )
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3), NULL, 1)`,
      [
        params.serviceId,
        params.serviceOptionId,
        params.priceName.slice(0, 120),
        params.unitPrice,
        params.currency,
        params.minQty ?? '1.00',
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // Categories
  // ---------------------------------------------------------------------------

  public async listCategories(query: ListCategoriesQuery): Promise<CatalogCategoryDto[]> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: (string | number | null)[] = [];

    if (!query.includeInactive) {
      conditions.push("status = 'ACTIVE'");
    } else if (query.status) {
      conditions.push('status = ?');
      params.push(query.status);
    }

    if (query.parentId !== undefined) {
      if (query.parentId === null) {
        conditions.push('parent_id IS NULL');
      } else {
        conditions.push('parent_id = ?');
        params.push(query.parentId);
      }
    }

    if (query.search) {
      conditions.push('(name LIKE ? OR description LIKE ?)');
      const like = `%${query.search}%`;
      params.push(like, like);
    }

    const rows = await this.db.queryRows<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM service_categories
       WHERE ${conditions.join(' AND ')}
       ORDER BY sort_order ASC, id ASC`,
      params,
    );

    const mapped = rows.map((row) => this.mapCategory(row));
    return query.tree ? this.buildCategoryTree(mapped) : mapped;
  }

  public async getCategoryById(categoryId: number, isAdmin: boolean): Promise<CatalogCategoryDto> {
    const statusClause = isAdmin ? '' : " AND status = 'ACTIVE'";
    const rows = await this.db.queryRows<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM service_categories
       WHERE id = ? AND deleted_at IS NULL${statusClause}
       LIMIT 1`,
      [categoryId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Service category not found.');
    }

    const childRows = await this.db.queryRows<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM service_categories
       WHERE parent_id = ? AND deleted_at IS NULL${statusClause}
       ORDER BY sort_order ASC, id ASC`,
      [categoryId],
    );

    return {
      ...this.mapCategory(rows[0]),
      children: childRows.map((c) => this.mapCategory(c)),
    };
  }

  public async createCategory(input: CreateCategoryInput): Promise<CatalogCategoryDto> {
    return this.db.withTransaction(async (conn) => {
      if (input.parentId !== null) {
        await this.ensureCategoryExists(conn, input.parentId);
      }

      let insertId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO service_categories (
             parent_id, code, slug, name, description, image_url, sort_order, status
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            input.parentId,
            input.code,
            input.slug,
            input.name,
            input.description,
            input.imageUrl,
            input.sortOrder,
            input.status,
          ],
        );
        insertId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'CATEGORY_CONFLICT',
            'A category with the same code or slug already exists.',
          );
        }
        throw err;
      }

      const [rows] = await conn.execute<CategoryRow[]>(
        `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
         FROM service_categories
         WHERE id = ?
         LIMIT 1`,
        [insertId],
      );
      return this.mapCategory(rows[0]);
    });
  }

  public async updateCategory(
    categoryId: number,
    patch: UpdateCategoryInput,
  ): Promise<CatalogCategoryDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureCategoryExists(conn, categoryId);

      if (patch.parentId !== undefined && patch.parentId !== null) {
        await this.assertNoCategoryCycle(conn, categoryId, patch.parentId);
      }

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.parentId !== undefined) {
        clauses.push('parent_id = ?');
        values.push(patch.parentId);
      }
      if (patch.name !== undefined) {
        clauses.push('name = ?');
        values.push(patch.name);
      }
      if (patch.slug !== undefined) {
        clauses.push('slug = ?');
        values.push(patch.slug);
      }
      if (patch.description !== undefined) {
        clauses.push('description = ?');
        values.push(patch.description);
      }
      if (patch.imageUrl !== undefined) {
        clauses.push('image_url = ?');
        values.push(patch.imageUrl);
      }
      if (patch.sortOrder !== undefined) {
        clauses.push('sort_order = ?');
        values.push(patch.sortOrder);
      }
      if (patch.status !== undefined) {
        clauses.push('status = ?');
        values.push(patch.status);
      }

      values.push(categoryId);
      try {
        await conn.execute(
          `UPDATE service_categories SET ${clauses.join(', ')} WHERE id = ?`,
          values,
        );
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'CATEGORY_CONFLICT',
            'Another category already uses this slug.',
          );
        }
        throw err;
      }

      const [rows] = await conn.execute<CategoryRow[]>(
        `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
         FROM service_categories
         WHERE id = ?
         LIMIT 1`,
        [categoryId],
      );
      return this.mapCategory(rows[0]);
    });
  }

  public async softDeleteCategory(categoryId: number): Promise<{ deleted: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureCategoryExists(conn, categoryId);
      const [usageRows] = await conn.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM services WHERE category_id = ? AND deleted_at IS NULL',
        [categoryId],
      );
      if (Number(usageRows[0]?.total ?? 0) > 0) {
        throw new AppHttpError(
          409,
          'CATEGORY_IN_USE',
          'Không thể ngừng danh mục vì vẫn còn dịch vụ đang sử dụng danh mục này.',
        );
      }

      await conn.execute(
        `UPDATE service_categories
         SET deleted_at = UTC_TIMESTAMP(3), status = 'ARCHIVED'
         WHERE id = ?`,
        [categoryId],
      );

      return { deleted: true, id: categoryId };
    });
  }

  // ---------------------------------------------------------------------------
  // Services
  // ---------------------------------------------------------------------------

  public async listServices(
    query: ListServicesQuery,
  ): Promise<{ items: CatalogServiceDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['s.deleted_at IS NULL', 'c.deleted_at IS NULL'];
    const params: (string | number)[] = [];

    if (!query.includeInactive) {
      conditions.push("s.status = 'ACTIVE'", "c.status = 'ACTIVE'");
    } else if (query.status) {
      conditions.push('s.status = ?');
      params.push(query.status);
    }

    if (query.categoryId !== undefined) {
      conditions.push('(s.category_id = ? OR c.parent_id = ?)');
      params.push(query.categoryId, query.categoryId);
    }

    if (query.search) {
      conditions.push('(s.name LIKE ? OR s.short_description LIKE ? OR s.description LIKE ?)');
      const like = `%${query.search}%`;
      params.push(like, like, like);
    }

    const whereSql = conditions.join(' AND ');

    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM services s
       INNER JOIN service_categories c ON c.id = s.category_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const serviceRows = await this.db.queryRows<ServiceRow[]>(
      `SELECT s.id, s.category_id, c.name AS category_name, s.code, s.slug, s.name,
              s.short_description, s.description, s.unit_label, s.base_price, s.currency,
              s.base_duration_minutes, s.min_quantity, s.max_quantity, s.required_staff_count,
              s.status, s.sort_order, s.created_at, s.updated_at
       FROM services s
       INNER JOIN service_categories c ON c.id = s.category_id
       WHERE ${whereSql}
       ORDER BY s.sort_order ASC, s.id ASC
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    const imagesByService = new Map<number, CatalogServiceImageDto[]>();
    if (serviceRows.length > 0) {
      const ids = serviceRows.map((row) => Number(row.id));
      const placeholders = ids.map(() => '?').join(', ');
      const imageRows = await this.db.queryRows<ServiceImageRow[]>(
        `SELECT id, service_id, image_url, alt_text, is_primary, sort_order
         FROM service_images
         WHERE service_id IN (${placeholders})
         ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        ids,
      );
      for (const imgRow of imageRows) {
        const sid = Number(imgRow.service_id);
        const list = imagesByService.get(sid) ?? [];
        list.push(this.mapImage(imgRow));
        imagesByService.set(sid, list);
      }
    }

    const items = serviceRows.map((row) =>
      this.mapService(row, imagesByService.get(Number(row.id)) ?? []),
    );

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  public async getServiceById(serviceId: number, isAdmin: boolean): Promise<CatalogServiceDto> {
    const statusClause = isAdmin ? '' : " AND s.status = 'ACTIVE' AND c.status = 'ACTIVE'";
    const serviceRows = await this.db.queryRows<ServiceRow[]>(
      `SELECT s.id, s.category_id, c.name AS category_name, s.code, s.slug, s.name,
              s.short_description, s.description, s.unit_label, s.base_price, s.currency,
              s.base_duration_minutes, s.min_quantity, s.max_quantity, s.required_staff_count,
              s.status, s.sort_order, s.created_at, s.updated_at
       FROM services s
       INNER JOIN service_categories c ON c.id = s.category_id
       WHERE s.id = ? AND s.deleted_at IS NULL AND c.deleted_at IS NULL${statusClause}
       LIMIT 1`,
      [serviceId],
    );

    if (serviceRows.length === 0) {
      throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
    }

    const imageRows = await this.db.queryRows<ServiceImageRow[]>(
      `SELECT id, service_id, image_url, alt_text, is_primary, sort_order
       FROM service_images
       WHERE service_id = ?
       ORDER BY is_primary DESC, sort_order ASC, id ASC`,
      [serviceId],
    );

    const activeOptClause = isAdmin ? '' : ' AND o.is_active = 1';
    const optionRows = await this.db.queryRows<ServiceOptionRow[]>(
      `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
              o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
              o.sort_order, o.created_at, o.updated_at,
              sp.unit_price AS active_price,
              sp.currency AS active_currency,
              s.base_price AS service_base_price,
              s.base_duration_minutes AS service_base_duration,
              s.currency AS service_currency
       FROM service_options o
       INNER JOIN services s ON s.id = o.service_id
       LEFT JOIN service_prices sp
         ON sp.id = (
           SELECT sp2.id
           FROM service_prices sp2
           WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
           ORDER BY sp2.id DESC
           LIMIT 1
         )
       WHERE o.service_id = ?${activeOptClause}
       ORDER BY o.sort_order ASC, o.id ASC`,
      [serviceId],
    );

    const packages = optionRows
      .filter((r) => r.option_type === 'PACKAGE_TIER')
      .map((r) => this.mapPackage(r));
    const options = optionRows
      .filter((r) => r.option_type !== 'PACKAGE_TIER')
      .map((r) => this.mapOption(r));

    const result: CatalogServiceDto = {
      ...this.mapService(
        serviceRows[0],
        imageRows.map((i) => this.mapImage(i)),
      ),
      packages,
      options,
    };

    if (isAdmin) {
      const priceRows = await this.db.queryRows<ServicePriceRow[]>(
        `SELECT id, service_id, service_option_id, price_name, unit_price,
                currency, effective_from, effective_to, is_active
         FROM service_prices
         WHERE service_id = ?
         ORDER BY id DESC`,
        [serviceId],
      );
      result.priceHistory = priceRows.map((p) => this.mapPriceHistory(p));
    }

    return result;
  }

  public async createService(input: CreateServiceInput): Promise<CatalogServiceDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureCategoryExists(conn, input.categoryId);

      let serviceId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO services (
             category_id, code, slug, name, short_description, description,
             unit_label, base_price, currency, base_duration_minutes,
             min_quantity, max_quantity, required_staff_count, status, sort_order
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            input.categoryId,
            input.code,
            input.slug,
            input.name,
            input.shortDescription,
            input.description,
            input.unitLabel,
            input.basePrice,
            input.currency,
            input.baseDurationMinutes,
            input.minQuantity,
            input.maxQuantity,
            input.requiredStaffCount,
            input.status,
            input.sortOrder,
          ],
        );
        serviceId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'SERVICE_CONFLICT',
            'A service with the same code or slug already exists.',
          );
        }
        throw err;
      }

      await this.appendPriceVersion(conn, {
        serviceId,
        serviceOptionId: null,
        priceName: 'Giá cơ bản',
        unitPrice: input.basePrice,
        currency: input.currency,
        minQty: input.minQuantity,
      });

      if (input.images.length > 0) {
        await this.replaceServiceImages(conn, serviceId, input.images);
      }

      const [rows] = await conn.execute<ServiceRow[]>(
        `SELECT s.id, s.category_id, c.name AS category_name, s.code, s.slug, s.name,
                s.short_description, s.description, s.unit_label, s.base_price, s.currency,
                s.base_duration_minutes, s.min_quantity, s.max_quantity, s.required_staff_count,
                s.status, s.sort_order, s.created_at, s.updated_at
         FROM services s
         INNER JOIN service_categories c ON c.id = s.category_id
         WHERE s.id = ?
         LIMIT 1`,
        [serviceId],
      );
      const [imageRows] = await conn.execute<ServiceImageRow[]>(
        `SELECT id, service_id, image_url, alt_text, is_primary, sort_order
         FROM service_images
         WHERE service_id = ?
         ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [serviceId],
      );

      return this.mapService(
        rows[0],
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async updateService(
    serviceId: number,
    patch: UpdateServiceInput,
  ): Promise<CatalogServiceDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, base_price, currency, min_quantity, max_quantity
         FROM services
         WHERE id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [serviceId],
      );
      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
      }
      const existing = existingRows[0];

      if (patch.categoryId !== undefined) {
        await this.ensureCategoryExists(conn, patch.categoryId);
      }

      const nextMinQty =
        patch.minQuantity !== undefined ? Number(patch.minQuantity) : Number(existing.min_quantity);
      const nextMaxQty =
        patch.maxQuantity !== undefined
          ? patch.maxQuantity === null
            ? null
            : Number(patch.maxQuantity)
          : existing.max_quantity === null
            ? null
            : Number(existing.max_quantity);
      if (nextMaxQty !== null && nextMaxQty < nextMinQty) {
        throw new AppHttpError(
          400,
          'VALIDATION_ERROR',
          'maxQuantity must be greater than or equal to minQuantity.',
        );
      }

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.categoryId !== undefined) {
        clauses.push('category_id = ?');
        values.push(patch.categoryId);
      }
      if (patch.name !== undefined) {
        clauses.push('name = ?');
        values.push(patch.name);
      }
      if (patch.slug !== undefined) {
        clauses.push('slug = ?');
        values.push(patch.slug);
      }
      if (patch.shortDescription !== undefined) {
        clauses.push('short_description = ?');
        values.push(patch.shortDescription);
      }
      if (patch.description !== undefined) {
        clauses.push('description = ?');
        values.push(patch.description);
      }
      if (patch.unitLabel !== undefined) {
        clauses.push('unit_label = ?');
        values.push(patch.unitLabel);
      }
      if (patch.basePrice !== undefined) {
        clauses.push('base_price = ?');
        values.push(patch.basePrice);
      }
      if (patch.baseDurationMinutes !== undefined) {
        clauses.push('base_duration_minutes = ?');
        values.push(patch.baseDurationMinutes);
      }
      if (patch.minQuantity !== undefined) {
        clauses.push('min_quantity = ?');
        values.push(patch.minQuantity);
      }
      if (patch.maxQuantity !== undefined) {
        clauses.push('max_quantity = ?');
        values.push(patch.maxQuantity);
      }
      if (patch.requiredStaffCount !== undefined) {
        clauses.push('required_staff_count = ?');
        values.push(patch.requiredStaffCount);
      }
      if (patch.status !== undefined) {
        clauses.push('status = ?');
        values.push(patch.status);
      }
      if (patch.sortOrder !== undefined) {
        clauses.push('sort_order = ?');
        values.push(patch.sortOrder);
      }

      if (clauses.length > 0) {
        values.push(serviceId);
        try {
          await conn.execute(`UPDATE services SET ${clauses.join(', ')} WHERE id = ?`, values);
        } catch (err) {
          if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
            throw new AppHttpError(
              409,
              'SERVICE_CONFLICT',
              'Another service already uses this slug.',
            );
          }
          throw err;
        }
      }

      // Append a new price history record if basePrice changed (never overwrite history)
      if (
        patch.basePrice !== undefined &&
        Number(patch.basePrice) !== Number(existing.base_price)
      ) {
        await this.appendPriceVersion(conn, {
          serviceId,
          serviceOptionId: null,
          priceName: 'Giá cơ bản cập nhật',
          unitPrice: patch.basePrice,
          currency: String(existing.currency),
          minQty: nextMinQty.toFixed(2),
        });
      }

      if (patch.images !== undefined) {
        await this.replaceServiceImages(conn, serviceId, patch.images);
      }

      const [rows] = await conn.execute<ServiceRow[]>(
        `SELECT s.id, s.category_id, c.name AS category_name, s.code, s.slug, s.name,
                s.short_description, s.description, s.unit_label, s.base_price, s.currency,
                s.base_duration_minutes, s.min_quantity, s.max_quantity, s.required_staff_count,
                s.status, s.sort_order, s.created_at, s.updated_at
         FROM services s
         INNER JOIN service_categories c ON c.id = s.category_id
         WHERE s.id = ?
         LIMIT 1`,
        [serviceId],
      );
      const [imageRows] = await conn.execute<ServiceImageRow[]>(
        `SELECT id, service_id, image_url, alt_text, is_primary, sort_order
         FROM service_images
         WHERE service_id = ?
         ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [serviceId],
      );

      return this.mapService(
        rows[0],
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async softDeleteService(serviceId: number): Promise<{ deleted: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM services WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [serviceId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
      }
      await conn.execute(
        `UPDATE services
         SET deleted_at = UTC_TIMESTAMP(3), status = 'INACTIVE'
         WHERE id = ?`,
        [serviceId],
      );
      return { deleted: true, id: serviceId };
    });
  }

  // ---------------------------------------------------------------------------
  // Packages (`option_type = 'PACKAGE_TIER'`)
  // ---------------------------------------------------------------------------

  public async createPackage(
    serviceId: number,
    input: CreatePackageInput,
  ): Promise<CatalogPackageDto> {
    return this.db.withTransaction(async (conn) => {
      const [svcRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, base_price, base_duration_minutes, currency
         FROM services
         WHERE id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [serviceId],
      );
      if (svcRows.length === 0) {
        throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
      }
      const svc = svcRows[0];
      const priceDelta = (Number(input.price) - Number(svc.base_price)).toFixed(2);
      const durationDelta = input.durationMinutes - Number(svc.base_duration_minutes);

      let packageId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO service_options (
             service_id, code, name, description, option_type,
             price_delta, duration_delta_minutes, is_required, is_active, sort_order
           )
           VALUES (?, ?, ?, ?, 'PACKAGE_TIER', ?, ?, ?, ?, ?)`,
          [
            serviceId,
            input.code,
            input.name,
            input.description,
            priceDelta,
            durationDelta,
            input.isRequired ? 1 : 0,
            input.isActive ? 1 : 0,
            input.sortOrder,
          ],
        );
        packageId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'PACKAGE_CONFLICT',
            'A package with this code already exists for this service.',
          );
        }
        throw err;
      }

      await this.appendPriceVersion(conn, {
        serviceId,
        serviceOptionId: packageId,
        priceName: input.name,
        unitPrice: input.price,
        currency: String(svc.currency),
      });

      const [rows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ?
         LIMIT 1`,
        [packageId],
      );
      return this.mapPackage(rows[0]);
    });
  }

  public async updatePackage(
    packageId: number,
    patch: UpdatePackageInput,
  ): Promise<CatalogPackageDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ? AND o.option_type = 'PACKAGE_TIER' AND s.deleted_at IS NULL
         FOR UPDATE`,
        [packageId],
      );

      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'PACKAGE_NOT_FOUND', 'Service package not found.');
      }
      const existing = existingRows[0];

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.name !== undefined) {
        clauses.push('name = ?');
        values.push(patch.name);
      }
      if (patch.description !== undefined) {
        clauses.push('description = ?');
        values.push(patch.description);
      }
      if (patch.price !== undefined) {
        const nextDelta = (Number(patch.price) - Number(existing.service_base_price)).toFixed(2);
        clauses.push('price_delta = ?');
        values.push(nextDelta);
      }
      if (patch.durationMinutes !== undefined) {
        const nextDurationDelta = patch.durationMinutes - Number(existing.service_base_duration);
        clauses.push('duration_delta_minutes = ?');
        values.push(nextDurationDelta);
      }
      if (patch.isRequired !== undefined) {
        clauses.push('is_required = ?');
        values.push(patch.isRequired ? 1 : 0);
      }
      if (patch.isActive !== undefined) {
        clauses.push('is_active = ?');
        values.push(patch.isActive ? 1 : 0);
      }
      if (patch.sortOrder !== undefined) {
        clauses.push('sort_order = ?');
        values.push(patch.sortOrder);
      }

      if (clauses.length > 0) {
        values.push(packageId);
        await conn.execute(`UPDATE service_options SET ${clauses.join(', ')} WHERE id = ?`, values);
      }

      const prevPrice =
        existing.active_price !== null
          ? Number(existing.active_price)
          : Math.max(0, Number(existing.service_base_price) + Number(existing.price_delta));

      if (patch.price !== undefined && Number(patch.price) !== prevPrice) {
        await this.appendPriceVersion(conn, {
          serviceId: Number(existing.service_id),
          serviceOptionId: packageId,
          priceName: patch.name ?? String(existing.name),
          unitPrice: patch.price,
          currency: String(existing.service_currency ?? 'VND'),
        });
      }

      const [updatedRows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ?
         LIMIT 1`,
        [packageId],
      );
      return this.mapPackage(updatedRows[0]);
    });
  }

  // ---------------------------------------------------------------------------
  // Additional Options (`option_type IN ('ADDON', 'PROPERTY_SIZE')`)
  // ---------------------------------------------------------------------------

  public async createOption(
    serviceId: number,
    input: CreateOptionInput,
  ): Promise<CatalogOptionDto> {
    return this.db.withTransaction(async (conn) => {
      const [svcRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, currency
         FROM services
         WHERE id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [serviceId],
      );
      if (svcRows.length === 0) {
        throw new AppHttpError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
      }
      const svc = svcRows[0];

      let optionId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO service_options (
             service_id, code, name, description, option_type,
             price_delta, duration_delta_minutes, is_required, is_active, sort_order
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            serviceId,
            input.code,
            input.name,
            input.description,
            input.optionType,
            input.price,
            input.durationMinutes,
            input.isRequired ? 1 : 0,
            input.isActive ? 1 : 0,
            input.sortOrder,
          ],
        );
        optionId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'OPTION_CONFLICT',
            'An option with this code already exists for this service.',
          );
        }
        throw err;
      }

      await this.appendPriceVersion(conn, {
        serviceId,
        serviceOptionId: optionId,
        priceName: input.name,
        unitPrice: input.price,
        currency: String(svc.currency),
      });

      const [rows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ?
         LIMIT 1`,
        [optionId],
      );
      return this.mapOption(rows[0]);
    });
  }

  public async updateOption(optionId: number, patch: UpdateOptionInput): Promise<CatalogOptionDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ? AND o.option_type IN ('ADDON', 'PROPERTY_SIZE') AND s.deleted_at IS NULL
         FOR UPDATE`,
        [optionId],
      );

      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'OPTION_NOT_FOUND', 'Service option not found.');
      }
      const existing = existingRows[0];

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.name !== undefined) {
        clauses.push('name = ?');
        values.push(patch.name);
      }
      if (patch.description !== undefined) {
        clauses.push('description = ?');
        values.push(patch.description);
      }
      if (patch.optionType !== undefined) {
        clauses.push('option_type = ?');
        values.push(patch.optionType);
      }
      if (patch.price !== undefined) {
        clauses.push('price_delta = ?');
        values.push(patch.price);
      }
      if (patch.durationMinutes !== undefined) {
        clauses.push('duration_delta_minutes = ?');
        values.push(patch.durationMinutes);
      }
      if (patch.isRequired !== undefined) {
        clauses.push('is_required = ?');
        values.push(patch.isRequired ? 1 : 0);
      }
      if (patch.isActive !== undefined) {
        clauses.push('is_active = ?');
        values.push(patch.isActive ? 1 : 0);
      }
      if (patch.sortOrder !== undefined) {
        clauses.push('sort_order = ?');
        values.push(patch.sortOrder);
      }

      if (clauses.length > 0) {
        values.push(optionId);
        await conn.execute(`UPDATE service_options SET ${clauses.join(', ')} WHERE id = ?`, values);
      }

      const prevPrice =
        existing.active_price !== null
          ? Number(existing.active_price)
          : Math.max(0, Number(existing.price_delta));

      if (patch.price !== undefined && Number(patch.price) !== prevPrice) {
        await this.appendPriceVersion(conn, {
          serviceId: Number(existing.service_id),
          serviceOptionId: optionId,
          priceName: patch.name ?? String(existing.name),
          unitPrice: patch.price,
          currency: String(existing.service_currency ?? 'VND'),
        });
      }

      const [updatedRows] = await conn.execute<ServiceOptionRow[]>(
        `SELECT o.id, o.service_id, o.code, o.name, o.description, o.option_type,
                o.price_delta, o.duration_delta_minutes, o.is_required, o.is_active,
                o.sort_order, o.created_at, o.updated_at,
                sp.unit_price AS active_price,
                sp.currency AS active_currency,
                s.base_price AS service_base_price,
                s.base_duration_minutes AS service_base_duration,
                s.currency AS service_currency
         FROM service_options o
         INNER JOIN services s ON s.id = o.service_id
         LEFT JOIN service_prices sp
           ON sp.id = (
             SELECT sp2.id FROM service_prices sp2
             WHERE sp2.service_option_id = o.id AND sp2.is_active = 1
             ORDER BY sp2.id DESC LIMIT 1
           )
         WHERE o.id = ?
         LIMIT 1`,
        [optionId],
      );
      return this.mapOption(updatedRows[0]);
    });
  }
}
