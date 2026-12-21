import type {
  PaginationMeta,
  ProductAttributeDto,
  ProductCategoryDto,
  ProductCategoryStatus,
  ProductDto,
  ProductImageDto,
  ProductPriceHistoryDto,
  ProductStatus,
  ProductVariantDto,
  ProductVariantStatus,
} from '@cleanhome/contracts';
import {
  AppHttpError,
  type IsolatedMysqlDatabase,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from '@cleanhome/shared';
import type {
  CreateProductCategoryInput,
  CreateProductInput,
  CreateVariantInput,
  ListProductCategoriesQuery,
  ListProductsQuery,
  ProductAttributeInput,
  ProductImageInput,
  UpdateProductCategoryInput,
  UpdateProductInput,
  UpdateVariantInput,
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
  status: ProductCategoryStatus;
  created_at: Date;
  updated_at: Date;
}

interface ProductRow extends RowDataPacket {
  id: number;
  category_id: number;
  category_name: string;
  sku: string;
  slug: string;
  name: string;
  short_description: string | null;
  description: string | null;
  brand: string | null;
  unit_label: string;
  base_price: string;
  compare_at_price: string | null;
  currency: string;
  has_variants: number;
  status: string;
  created_at: Date;
  updated_at: Date;
}

interface VariantRow extends RowDataPacket {
  id: number;
  product_id: number;
  sku: string;
  variant_name: string;
  price: string;
  compare_at_price: string | null;
  currency: string;
  weight_grams: number | null;
  is_default: number;
  status: ProductVariantStatus;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

interface AttributeRow extends RowDataPacket {
  id: number;
  product_id: number;
  variant_id: number | null;
  attribute_key: string;
  attribute_label: string;
  attribute_value: string;
  sort_order: number;
}

interface ImageRow extends RowDataPacket {
  id: number;
  product_id: number;
  variant_id: number | null;
  image_url: string;
  alt_text: string | null;
  is_primary: number;
  sort_order: number;
}

interface PriceHistoryRow extends RowDataPacket {
  id: number;
  product_id: number;
  variant_id: number | null;
  price: string;
  compare_at_price: string | null;
  currency: string;
  effective_from: Date;
  effective_to: Date | null;
  is_active: number;
  change_reason: string | null;
}

function getMysqlErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
}

function toFixedDecimal(value: string | number): string {
  return Number(value).toFixed(2);
}

function normalizeProductStatus(status: string): ProductStatus {
  if (status === 'ACTIVE' || status === 'INACTIVE' || status === 'ARCHIVED') {
    return status;
  }
  return 'ARCHIVED';
}

export class ProductRepository {
  private readonly db: IsolatedMysqlDatabase;

  constructor(db: IsolatedMysqlDatabase) {
    this.db = db;
  }

  private mapCategory(row: CategoryRow): ProductCategoryDto {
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

  private mapAttribute(row: AttributeRow): ProductAttributeDto {
    return {
      id: Number(row.id),
      attributeKey: String(row.attribute_key),
      attributeLabel: String(row.attribute_label),
      attributeValue: String(row.attribute_value),
      sortOrder: Number(row.sort_order),
    };
  }

  private mapImage(row: ImageRow): ProductImageDto {
    return {
      id: Number(row.id),
      variantId: row.variant_id === null ? null : Number(row.variant_id),
      imageUrl: String(row.image_url),
      altText: row.alt_text === null ? null : String(row.alt_text),
      isPrimary: Number(row.is_primary) === 1,
      sortOrder: Number(row.sort_order),
    };
  }

  private mapVariant(
    row: VariantRow,
    attributes: ProductAttributeDto[] = [],
    images: ProductImageDto[] = [],
  ): ProductVariantDto {
    return {
      id: Number(row.id),
      productId: Number(row.product_id),
      sku: String(row.sku),
      variantName: String(row.variant_name),
      price: toFixedDecimal(row.price),
      compareAtPrice: row.compare_at_price === null ? null : toFixedDecimal(row.compare_at_price),
      currency: String(row.currency ?? 'VND'),
      weightGrams: row.weight_grams === null ? null : Number(row.weight_grams),
      isDefault: Number(row.is_default) === 1,
      status: row.status,
      sortOrder: Number(row.sort_order),
      attributes,
      images,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapPriceHistory(row: PriceHistoryRow): ProductPriceHistoryDto {
    return {
      id: Number(row.id),
      productId: Number(row.product_id),
      variantId: row.variant_id === null ? null : Number(row.variant_id),
      price: toFixedDecimal(row.price),
      compareAtPrice: row.compare_at_price === null ? null : toFixedDecimal(row.compare_at_price),
      currency: String(row.currency),
      effectiveFrom: new Date(row.effective_from).toISOString(),
      effectiveTo: row.effective_to === null ? null : new Date(row.effective_to).toISOString(),
      isActive: Number(row.is_active) === 1,
      changeReason: row.change_reason === null ? null : String(row.change_reason),
    };
  }

  private mapProduct(
    row: ProductRow,
    attributes: ProductAttributeDto[] = [],
    images: ProductImageDto[] = [],
  ): ProductDto {
    return {
      id: Number(row.id),
      categoryId: Number(row.category_id),
      categoryName: row.category_name ? String(row.category_name) : undefined,
      sku: String(row.sku),
      slug: String(row.slug),
      name: String(row.name),
      shortDescription: row.short_description === null ? null : String(row.short_description),
      description: row.description === null ? null : String(row.description),
      brand: row.brand === null ? null : String(row.brand),
      unitLabel: String(row.unit_label),
      basePrice: toFixedDecimal(row.base_price),
      compareAtPrice: row.compare_at_price === null ? null : toFixedDecimal(row.compare_at_price),
      currency: String(row.currency),
      hasVariants: Number(row.has_variants) === 1,
      status: normalizeProductStatus(String(row.status)),
      attributes,
      images,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private buildCategoryTree(items: ProductCategoryDto[]): ProductCategoryDto[] {
    const nodeMap = new Map<number, ProductCategoryDto>();
    const roots: ProductCategoryDto[] = [];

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
       FROM product_categories
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [categoryId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Product category not found.');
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
        'SELECT parent_id FROM product_categories WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [cursor],
      );
      const rows = queryResult[0];
      if (rows.length === 0) {
        throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Parent category not found.');
      }
      cursor = rows[0].parent_id === null ? null : Number(rows[0].parent_id);
    }
  }

  private async replaceAttributes(
    conn: PoolConnection,
    productId: number,
    variantId: number | null,
    attributes: ProductAttributeInput[],
  ): Promise<void> {
    if (variantId === null) {
      await conn.execute(
        'DELETE FROM product_attributes WHERE product_id = ? AND variant_id IS NULL',
        [productId],
      );
    } else {
      await conn.execute('DELETE FROM product_attributes WHERE product_id = ? AND variant_id = ?', [
        productId,
        variantId,
      ]);
    }

    for (const attr of attributes) {
      await conn.execute(
        `INSERT INTO product_attributes (
           product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          productId,
          variantId,
          attr.attributeKey,
          attr.attributeLabel,
          attr.attributeValue,
          attr.sortOrder,
        ],
      );
    }
  }

  private async replaceImages(
    conn: PoolConnection,
    productId: number,
    variantId: number | null,
    images: ProductImageInput[],
  ): Promise<void> {
    if (variantId === null) {
      await conn.execute('DELETE FROM product_images WHERE product_id = ? AND variant_id IS NULL', [
        productId,
      ]);
    } else {
      await conn.execute('DELETE FROM product_images WHERE product_id = ? AND variant_id = ?', [
        productId,
        variantId,
      ]);
    }

    if (images.length === 0) return;

    let hasPrimary = images.some((img) => img.isPrimary);
    for (let idx = 0; idx < images.length; idx += 1) {
      const img = images[idx];
      const isPrimary = img.isPrimary || (!hasPrimary && idx === 0);
      if (isPrimary) hasPrimary = true;
      await conn.execute(
        `INSERT INTO product_images (product_id, variant_id, image_url, alt_text, is_primary, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [productId, variantId, img.imageUrl, img.altText, isPrimary ? 1 : 0, img.sortOrder],
      );
    }
  }

  /**
   * Appends a new immutable row in `product_price_history` and expires the
   * previous active price row so historical pricing is NEVER overwritten.
   */
  private async appendPriceVersion(
    conn: PoolConnection,
    params: {
      productId: number;
      variantId: number | null;
      price: string;
      compareAtPrice: string | null;
      currency: string;
      changeReason?: string | null;
    },
  ): Promise<void> {
    if (params.variantId === null) {
      await conn.execute(
        `UPDATE product_price_history
         SET is_active = 0, effective_to = UTC_TIMESTAMP(3)
         WHERE product_id = ? AND variant_id IS NULL AND is_active = 1`,
        [params.productId],
      );
    } else {
      await conn.execute(
        `UPDATE product_price_history
         SET is_active = 0, effective_to = UTC_TIMESTAMP(3)
         WHERE product_id = ? AND variant_id = ? AND is_active = 1`,
        [params.productId, params.variantId],
      );
    }

    await conn.execute(
      `INSERT INTO product_price_history (
         product_id, variant_id, price, compare_at_price, currency,
         effective_from, effective_to, is_active, change_reason
       )
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3), NULL, 1, ?)`,
      [
        params.productId,
        params.variantId,
        params.price,
        params.compareAtPrice,
        params.currency,
        params.changeReason ?? null,
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // Product Categories
  // ---------------------------------------------------------------------------

  public async listCategories(query: ListProductCategoriesQuery): Promise<ProductCategoryDto[]> {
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
       FROM product_categories
       WHERE ${conditions.join(' AND ')}
       ORDER BY sort_order ASC, id ASC`,
      params,
    );

    const mapped = rows.map((row) => this.mapCategory(row));
    return query.tree ? this.buildCategoryTree(mapped) : mapped;
  }

  public async getCategoryById(categoryId: number, isAdmin: boolean): Promise<ProductCategoryDto> {
    const statusClause = isAdmin ? '' : " AND status = 'ACTIVE'";
    const rows = await this.db.queryRows<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM product_categories
       WHERE id = ? AND deleted_at IS NULL${statusClause}
       LIMIT 1`,
      [categoryId],
    );
    if (rows.length === 0) {
      throw new AppHttpError(404, 'CATEGORY_NOT_FOUND', 'Product category not found.');
    }

    const childRows = await this.db.queryRows<CategoryRow[]>(
      `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
       FROM product_categories
       WHERE parent_id = ? AND deleted_at IS NULL${statusClause}
       ORDER BY sort_order ASC, id ASC`,
      [categoryId],
    );

    return {
      ...this.mapCategory(rows[0]),
      children: childRows.map((c) => this.mapCategory(c)),
    };
  }

  public async createCategory(input: CreateProductCategoryInput): Promise<ProductCategoryDto> {
    return this.db.withTransaction(async (conn) => {
      if (input.parentId !== null) {
        await this.ensureCategoryExists(conn, input.parentId);
      }

      let insertId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO product_categories (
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
            'A product category with the same code or slug already exists.',
          );
        }
        throw err;
      }

      const [rows] = await conn.execute<CategoryRow[]>(
        `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
         FROM product_categories
         WHERE id = ?
         LIMIT 1`,
        [insertId],
      );
      return this.mapCategory(rows[0]);
    });
  }

  public async updateCategory(
    categoryId: number,
    patch: UpdateProductCategoryInput,
  ): Promise<ProductCategoryDto> {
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
          `UPDATE product_categories SET ${clauses.join(', ')} WHERE id = ?`,
          values,
        );
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'CATEGORY_CONFLICT',
            'Another product category already uses this slug.',
          );
        }
        throw err;
      }

      const [rows] = await conn.execute<CategoryRow[]>(
        `SELECT id, parent_id, code, slug, name, description, image_url, sort_order, status, created_at, updated_at
         FROM product_categories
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
        'SELECT COUNT(*) AS total FROM products WHERE category_id = ? AND deleted_at IS NULL',
        [categoryId],
      );
      if (Number(usageRows[0]?.total ?? 0) > 0) {
        throw new AppHttpError(
          409,
          'CATEGORY_IN_USE',
          'Không thể ngừng danh mục vì vẫn còn sản phẩm đang sử dụng danh mục này.',
        );
      }
      await conn.execute(
        `UPDATE product_categories
         SET deleted_at = UTC_TIMESTAMP(3), status = 'ARCHIVED'
         WHERE id = ?`,
        [categoryId],
      );
      return { deleted: true, id: categoryId };
    });
  }

  // ---------------------------------------------------------------------------
  // Products
  // ---------------------------------------------------------------------------

  public async listProducts(
    query: ListProductsQuery,
  ): Promise<{ items: ProductDto[]; meta: PaginationMeta }> {
    const conditions: string[] = ['p.deleted_at IS NULL', 'c.deleted_at IS NULL'];
    const params: (string | number)[] = [];

    if (!query.includeInactive) {
      conditions.push("p.status = 'ACTIVE'", "c.status = 'ACTIVE'");
    } else if (query.status) {
      conditions.push('p.status = ?');
      params.push(query.status);
    }

    if (query.categoryId !== undefined) {
      conditions.push('(p.category_id = ? OR c.parent_id = ?)');
      params.push(query.categoryId, query.categoryId);
    }

    if (query.brand) {
      conditions.push('p.brand = ?');
      params.push(query.brand);
    }

    if (query.search) {
      conditions.push(
        '(p.name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ? OR p.short_description LIKE ?)',
      );
      const like = `%${query.search}%`;
      params.push(like, like, like, like);
    }

    const whereSql = conditions.join(' AND ');

    const countRows = await this.db.queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM products p
       INNER JOIN product_categories c ON c.id = p.category_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const productRows = await this.db.queryRows<ProductRow[]>(
      `SELECT p.id, p.category_id, c.name AS category_name, p.sku, p.slug, p.name,
              p.short_description, p.description, p.brand, p.unit_label, p.base_price,
              p.compare_at_price, p.currency, p.has_variants, p.status,
              p.created_at, p.updated_at
       FROM products p
       INNER JOIN product_categories c ON c.id = p.category_id
       WHERE ${whereSql}
       ORDER BY p.id DESC
       LIMIT ${Number(query.limit)} OFFSET ${Number(offset)}`,
      params,
    );

    const imagesByProduct = new Map<number, ProductImageDto[]>();
    const attrsByProduct = new Map<number, ProductAttributeDto[]>();

    if (productRows.length > 0) {
      const ids = productRows.map((row) => Number(row.id));
      const placeholders = ids.map(() => '?').join(', ');

      const imageRows = await this.db.queryRows<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images
         WHERE product_id IN (${placeholders}) AND variant_id IS NULL
         ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        ids,
      );
      for (const row of imageRows) {
        const pid = Number(row.product_id);
        const list = imagesByProduct.get(pid) ?? [];
        list.push(this.mapImage(row));
        imagesByProduct.set(pid, list);
      }

      const attrRows = await this.db.queryRows<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes
         WHERE product_id IN (${placeholders}) AND variant_id IS NULL
         ORDER BY sort_order ASC, id ASC`,
        ids,
      );
      for (const row of attrRows) {
        const pid = Number(row.product_id);
        const list = attrsByProduct.get(pid) ?? [];
        list.push(this.mapAttribute(row));
        attrsByProduct.set(pid, list);
      }
    }

    const items = productRows.map((row) =>
      this.mapProduct(
        row,
        attrsByProduct.get(Number(row.id)) ?? [],
        imagesByProduct.get(Number(row.id)) ?? [],
      ),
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

  public async getProductById(productId: number, isAdmin: boolean): Promise<ProductDto> {
    const statusClause = isAdmin ? '' : " AND p.status = 'ACTIVE' AND c.status = 'ACTIVE'";
    const productRows = await this.db.queryRows<ProductRow[]>(
      `SELECT p.id, p.category_id, c.name AS category_name, p.sku, p.slug, p.name,
              p.short_description, p.description, p.brand, p.unit_label, p.base_price,
              p.compare_at_price, p.currency, p.has_variants, p.status,
              p.created_at, p.updated_at
       FROM products p
       INNER JOIN product_categories c ON c.id = p.category_id
       WHERE p.id = ? AND p.deleted_at IS NULL AND c.deleted_at IS NULL${statusClause}
       LIMIT 1`,
      [productId],
    );
    if (productRows.length === 0) {
      throw new AppHttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    }

    const [attrRows, imageRows, variantRows] = await Promise.all([
      this.db.queryRows<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes
         WHERE product_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [productId],
      ),
      this.db.queryRows<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images
         WHERE product_id = ?
         ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [productId],
      ),
      this.db.queryRows<VariantRow[]>(
        `SELECT pv.id, pv.product_id, pv.sku, pv.variant_name, pv.price, pv.compare_at_price,
                p.currency, pv.weight_grams, pv.is_default, pv.status, pv.sort_order,
                pv.created_at, pv.updated_at
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.product_id = ? AND pv.deleted_at IS NULL${isAdmin ? '' : " AND pv.status = 'ACTIVE'"}
         ORDER BY pv.is_default DESC, pv.sort_order ASC, pv.id ASC`,
        [productId],
      ),
    ]);

    const productAttrs = attrRows
      .filter((a) => a.variant_id === null)
      .map((a) => this.mapAttribute(a));
    const productImages = imageRows
      .filter((i) => i.variant_id === null)
      .map((i) => this.mapImage(i));

    const variants = variantRows.map((v) => {
      const vid = Number(v.id);
      const vAttrs = attrRows
        .filter((a) => Number(a.variant_id) === vid)
        .map((a) => this.mapAttribute(a));
      const vImages = imageRows
        .filter((i) => Number(i.variant_id) === vid)
        .map((i) => this.mapImage(i));
      return this.mapVariant(v, vAttrs, vImages);
    });

    const result: ProductDto = {
      ...this.mapProduct(productRows[0], productAttrs, productImages),
      variants,
    };

    if (isAdmin) {
      const historyRows = await this.db.queryRows<PriceHistoryRow[]>(
        `SELECT id, product_id, variant_id, price, compare_at_price, currency,
                effective_from, effective_to, is_active, change_reason
         FROM product_price_history
         WHERE product_id = ?
         ORDER BY id DESC`,
        [productId],
      );
      result.priceHistory = historyRows.map((h) => this.mapPriceHistory(h));
    }

    return result;
  }

  public async createProduct(input: CreateProductInput): Promise<ProductDto> {
    return this.db.withTransaction(async (conn) => {
      await this.ensureCategoryExists(conn, input.categoryId);

      let productId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO products (
             category_id, sku, slug, name, short_description, description,
             brand, unit_label, base_price, compare_at_price, currency, has_variants, status
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
          [
            input.categoryId,
            input.sku,
            input.slug,
            input.name,
            input.shortDescription,
            input.description,
            input.brand,
            input.unitLabel,
            input.basePrice,
            input.compareAtPrice,
            input.currency,
            input.status,
          ],
        );
        productId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('uq_products_sku')) {
            throw new AppHttpError(
              409,
              'SKU_ALREADY_EXISTS',
              'A product with this SKU already exists.',
            );
          }
          throw new AppHttpError(
            409,
            'PRODUCT_CONFLICT',
            'A product with the same SKU or slug already exists.',
          );
        }
        throw err;
      }

      await this.appendPriceVersion(conn, {
        productId,
        variantId: null,
        price: input.basePrice,
        compareAtPrice: input.compareAtPrice,
        currency: input.currency,
        changeReason: 'Initial product price',
      });

      if (input.attributes.length > 0) {
        await this.replaceAttributes(conn, productId, null, input.attributes);
      }
      if (input.images.length > 0) {
        await this.replaceImages(conn, productId, null, input.images);
      }

      const [rows] = await conn.execute<ProductRow[]>(
        `SELECT p.id, p.category_id, c.name AS category_name, p.sku, p.slug, p.name,
                p.short_description, p.description, p.brand, p.unit_label, p.base_price,
                p.compare_at_price, p.currency, p.has_variants, p.status,
                p.created_at, p.updated_at
         FROM products p
         INNER JOIN product_categories c ON c.id = p.category_id
         WHERE p.id = ?
         LIMIT 1`,
        [productId],
      );
      const [attrRows] = await conn.execute<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes WHERE product_id = ? AND variant_id IS NULL ORDER BY sort_order ASC, id ASC`,
        [productId],
      );
      const [imageRows] = await conn.execute<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images WHERE product_id = ? AND variant_id IS NULL ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [productId],
      );

      return this.mapProduct(
        rows[0],
        attrRows.map((a) => this.mapAttribute(a)),
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async updateProduct(productId: number, patch: UpdateProductInput): Promise<ProductDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, base_price, compare_at_price, currency
         FROM products
         WHERE id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [productId],
      );
      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }
      const existing = existingRows[0];

      if (patch.categoryId !== undefined) {
        await this.ensureCategoryExists(conn, patch.categoryId);
      }

      const nextBasePrice =
        patch.basePrice !== undefined
          ? patch.basePrice
          : toFixedDecimal(String(existing.base_price));
      const nextCompareAtPrice =
        patch.compareAtPrice !== undefined
          ? patch.compareAtPrice
          : existing.compare_at_price === null
            ? null
            : toFixedDecimal(String(existing.compare_at_price));

      if (nextCompareAtPrice !== null && Number(nextCompareAtPrice) < Number(nextBasePrice)) {
        throw new AppHttpError(
          400,
          'VALIDATION_ERROR',
          'compareAtPrice must be greater than or equal to basePrice.',
        );
      }

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.categoryId !== undefined) {
        clauses.push('category_id = ?');
        values.push(patch.categoryId);
      }
      if (patch.sku !== undefined) {
        clauses.push('sku = ?');
        values.push(patch.sku);
      }
      if (patch.slug !== undefined) {
        clauses.push('slug = ?');
        values.push(patch.slug);
      }
      if (patch.name !== undefined) {
        clauses.push('name = ?');
        values.push(patch.name);
      }
      if (patch.shortDescription !== undefined) {
        clauses.push('short_description = ?');
        values.push(patch.shortDescription);
      }
      if (patch.description !== undefined) {
        clauses.push('description = ?');
        values.push(patch.description);
      }
      if (patch.brand !== undefined) {
        clauses.push('brand = ?');
        values.push(patch.brand);
      }
      if (patch.unitLabel !== undefined) {
        clauses.push('unit_label = ?');
        values.push(patch.unitLabel);
      }
      if (patch.basePrice !== undefined) {
        clauses.push('base_price = ?');
        values.push(patch.basePrice);
      }
      if (patch.compareAtPrice !== undefined) {
        clauses.push('compare_at_price = ?');
        values.push(patch.compareAtPrice);
      }
      if (patch.status !== undefined) {
        clauses.push('status = ?');
        values.push(patch.status);
      }

      if (clauses.length > 0) {
        values.push(productId);
        try {
          await conn.execute(`UPDATE products SET ${clauses.join(', ')} WHERE id = ?`, values);
        } catch (err) {
          if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
            const msg = err instanceof Error ? err.message : '';
            if (msg.includes('uq_products_sku')) {
              throw new AppHttpError(
                409,
                'SKU_ALREADY_EXISTS',
                'Another product already uses this SKU.',
              );
            }
            throw new AppHttpError(
              409,
              'PRODUCT_CONFLICT',
              'Another product already uses this slug.',
            );
          }
          throw err;
        }
      }

      const prevBasePrice = toFixedDecimal(String(existing.base_price));
      const prevCompareAt =
        existing.compare_at_price === null
          ? null
          : toFixedDecimal(String(existing.compare_at_price));
      if (nextBasePrice !== prevBasePrice || nextCompareAtPrice !== prevCompareAt) {
        await this.appendPriceVersion(conn, {
          productId,
          variantId: null,
          price: nextBasePrice,
          compareAtPrice: nextCompareAtPrice,
          currency: String(existing.currency),
          changeReason: patch.priceChangeReason ?? 'Product price updated',
        });
      }

      if (patch.attributes !== undefined) {
        await this.replaceAttributes(conn, productId, null, patch.attributes);
      }
      if (patch.images !== undefined) {
        await this.replaceImages(conn, productId, null, patch.images);
      }

      const [rows] = await conn.execute<ProductRow[]>(
        `SELECT p.id, p.category_id, c.name AS category_name, p.sku, p.slug, p.name,
                p.short_description, p.description, p.brand, p.unit_label, p.base_price,
                p.compare_at_price, p.currency, p.has_variants, p.status,
                p.created_at, p.updated_at
         FROM products p
         INNER JOIN product_categories c ON c.id = p.category_id
         WHERE p.id = ?
         LIMIT 1`,
        [productId],
      );
      const [attrRows] = await conn.execute<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes WHERE product_id = ? AND variant_id IS NULL ORDER BY sort_order ASC, id ASC`,
        [productId],
      );
      const [imageRows] = await conn.execute<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images WHERE product_id = ? AND variant_id IS NULL ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [productId],
      );

      return this.mapProduct(
        rows[0],
        attrRows.map((a) => this.mapAttribute(a)),
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async softDeleteProduct(productId: number): Promise<{ deleted: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [productId],
      );
      if (rows.length === 0) {
        throw new AppHttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }
      await conn.execute(
        `UPDATE products
         SET deleted_at = UTC_TIMESTAMP(3), status = 'ARCHIVED'
         WHERE id = ?`,
        [productId],
      );
      return { deleted: true, id: productId };
    });
  }

  // ---------------------------------------------------------------------------
  // Product Variants
  // ---------------------------------------------------------------------------

  public async createVariant(
    productId: number,
    input: CreateVariantInput,
  ): Promise<ProductVariantDto> {
    return this.db.withTransaction(async (conn) => {
      const [prodRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, currency FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE`,
        [productId],
      );
      if (prodRows.length === 0) {
        throw new AppHttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }
      const productCurrency = String(prodRows[0].currency);

      const [countRows] = await conn.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS active_count FROM product_variants WHERE product_id = ? AND deleted_at IS NULL',
        [productId],
      );
      const activeCount = Number(countRows[0]?.active_count ?? 0);
      const shouldSetDefault = input.isDefault || activeCount === 0;

      if (shouldSetDefault && activeCount > 0) {
        await conn.execute(
          'UPDATE product_variants SET is_default = 0 WHERE product_id = ? AND deleted_at IS NULL',
          [productId],
        );
      }

      let variantId: number;
      try {
        const [result] = await conn.execute<ResultSetHeader>(
          `INSERT INTO product_variants (
             product_id, sku, variant_name, price, compare_at_price,
             weight_grams, is_default, status, sort_order
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            productId,
            input.sku,
            input.variantName,
            input.price,
            input.compareAtPrice,
            input.weightGrams,
            shouldSetDefault ? 1 : 0,
            input.status,
            input.sortOrder,
          ],
        );
        variantId = result.insertId;
      } catch (err) {
        if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
          throw new AppHttpError(
            409,
            'SKU_ALREADY_EXISTS',
            'A product variant with this SKU already exists.',
          );
        }
        throw err;
      }

      await conn.execute('UPDATE products SET has_variants = 1 WHERE id = ?', [productId]);

      await this.appendPriceVersion(conn, {
        productId,
        variantId,
        price: input.price,
        compareAtPrice: input.compareAtPrice,
        currency: productCurrency,
        changeReason: 'Initial variant price',
      });

      if (input.attributes.length > 0) {
        await this.replaceAttributes(conn, productId, variantId, input.attributes);
      }
      if (input.images.length > 0) {
        await this.replaceImages(conn, productId, variantId, input.images);
      }

      const [rows] = await conn.execute<VariantRow[]>(
        `SELECT pv.id, pv.product_id, pv.sku, pv.variant_name, pv.price, pv.compare_at_price,
                p.currency, pv.weight_grams, pv.is_default, pv.status, pv.sort_order,
                pv.created_at, pv.updated_at
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ?
         LIMIT 1`,
        [variantId],
      );
      const [attrRows] = await conn.execute<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes WHERE product_id = ? AND variant_id = ? ORDER BY sort_order ASC, id ASC`,
        [productId, variantId],
      );
      const [imageRows] = await conn.execute<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images WHERE product_id = ? AND variant_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [productId, variantId],
      );

      return this.mapVariant(
        rows[0],
        attrRows.map((a) => this.mapAttribute(a)),
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async updateVariant(
    variantId: number,
    patch: UpdateVariantInput,
  ): Promise<ProductVariantDto> {
    return this.db.withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<VariantRow[]>(
        `SELECT pv.id, pv.product_id, pv.sku, pv.variant_name, pv.price, pv.compare_at_price,
                p.currency, pv.weight_grams, pv.is_default, pv.status, pv.sort_order,
                pv.created_at, pv.updated_at
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ? AND pv.deleted_at IS NULL AND p.deleted_at IS NULL
         FOR UPDATE`,
        [variantId],
      );
      if (existingRows.length === 0) {
        throw new AppHttpError(404, 'VARIANT_NOT_FOUND', 'Product variant not found.');
      }
      const existing = existingRows[0];
      const productId = Number(existing.product_id);

      const nextPrice =
        patch.price !== undefined ? patch.price : toFixedDecimal(String(existing.price));
      const nextCompareAtPrice =
        patch.compareAtPrice !== undefined
          ? patch.compareAtPrice
          : existing.compare_at_price === null
            ? null
            : toFixedDecimal(String(existing.compare_at_price));

      if (nextCompareAtPrice !== null && Number(nextCompareAtPrice) < Number(nextPrice)) {
        throw new AppHttpError(
          400,
          'VALIDATION_ERROR',
          'compareAtPrice must be greater than or equal to price.',
        );
      }

      if (patch.isDefault === true) {
        await conn.execute(
          `UPDATE product_variants
           SET is_default = 0
           WHERE product_id = ? AND id <> ? AND deleted_at IS NULL`,
          [productId, variantId],
        );
      }

      const clauses: string[] = [];
      const values: (string | number | null)[] = [];

      if (patch.sku !== undefined) {
        clauses.push('sku = ?');
        values.push(patch.sku);
      }
      if (patch.variantName !== undefined) {
        clauses.push('variant_name = ?');
        values.push(patch.variantName);
      }
      if (patch.price !== undefined) {
        clauses.push('price = ?');
        values.push(patch.price);
      }
      if (patch.compareAtPrice !== undefined) {
        clauses.push('compare_at_price = ?');
        values.push(patch.compareAtPrice);
      }
      if (patch.weightGrams !== undefined) {
        clauses.push('weight_grams = ?');
        values.push(patch.weightGrams);
      }
      if (patch.isDefault !== undefined) {
        clauses.push('is_default = ?');
        values.push(patch.isDefault ? 1 : 0);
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
        values.push(variantId);
        try {
          await conn.execute(
            `UPDATE product_variants SET ${clauses.join(', ')} WHERE id = ?`,
            values,
          );
        } catch (err) {
          if (getMysqlErrorCode(err) === 'ER_DUP_ENTRY') {
            throw new AppHttpError(
              409,
              'SKU_ALREADY_EXISTS',
              'Another product variant already uses this SKU.',
            );
          }
          throw err;
        }
      }

      const prevPrice = toFixedDecimal(String(existing.price));
      const prevCompareAt =
        existing.compare_at_price === null
          ? null
          : toFixedDecimal(String(existing.compare_at_price));
      if (nextPrice !== prevPrice || nextCompareAtPrice !== prevCompareAt) {
        await this.appendPriceVersion(conn, {
          productId,
          variantId,
          price: nextPrice,
          compareAtPrice: nextCompareAtPrice,
          currency: String(existing.currency),
          changeReason: patch.priceChangeReason ?? 'Variant price updated',
        });
      }

      if (patch.attributes !== undefined) {
        await this.replaceAttributes(conn, productId, variantId, patch.attributes);
      }
      if (patch.images !== undefined) {
        await this.replaceImages(conn, productId, variantId, patch.images);
      }

      const [updatedRows] = await conn.execute<VariantRow[]>(
        `SELECT pv.id, pv.product_id, pv.sku, pv.variant_name, pv.price, pv.compare_at_price,
                p.currency, pv.weight_grams, pv.is_default, pv.status, pv.sort_order,
                pv.created_at, pv.updated_at
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ?
         LIMIT 1`,
        [variantId],
      );
      const [attrRows] = await conn.execute<AttributeRow[]>(
        `SELECT id, product_id, variant_id, attribute_key, attribute_label, attribute_value, sort_order
         FROM product_attributes WHERE product_id = ? AND variant_id = ? ORDER BY sort_order ASC, id ASC`,
        [productId, variantId],
      );
      const [imageRows] = await conn.execute<ImageRow[]>(
        `SELECT id, product_id, variant_id, image_url, alt_text, is_primary, sort_order
         FROM product_images WHERE product_id = ? AND variant_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC`,
        [productId, variantId],
      );

      return this.mapVariant(
        updatedRows[0],
        attrRows.map((a) => this.mapAttribute(a)),
        imageRows.map((i) => this.mapImage(i)),
      );
    });
  }

  public async softDeleteVariant(variantId: number): Promise<{ deleted: boolean; id: number }> {
    return this.db.withTransaction(async (conn) => {
      const [targetRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, product_id, is_default
         FROM product_variants
         WHERE id = ? AND deleted_at IS NULL
         FOR UPDATE`,
        [variantId],
      );
      if (targetRows.length === 0) {
        throw new AppHttpError(404, 'VARIANT_NOT_FOUND', 'Product variant not found.');
      }

      const productId = Number(targetRows[0].product_id);
      const wasDefault = Number(targetRows[0].is_default) === 1;

      await conn.execute(
        `UPDATE product_variants
         SET deleted_at = UTC_TIMESTAMP(3), status = 'INACTIVE', is_default = 0
         WHERE id = ?`,
        [variantId],
      );

      const [remainingRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM product_variants
         WHERE product_id = ? AND deleted_at IS NULL
         ORDER BY id ASC
         FOR UPDATE`,
        [productId],
      );

      if (remainingRows.length === 0) {
        await conn.execute('UPDATE products SET has_variants = 0 WHERE id = ?', [productId]);
      } else if (wasDefault) {
        await conn.execute('UPDATE product_variants SET is_default = 1 WHERE id = ?', [
          remainingRows[0].id,
        ]);
      }

      return { deleted: true, id: variantId };
    });
  }
}
