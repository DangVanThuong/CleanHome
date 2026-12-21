export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    await conn.execute(
      `INSERT INTO warehouses (code, name, address, is_default, status)
       VALUES (
         'WH-HCM-01',
         'Kho trung tâm CleanHome TP.HCM',
         'Khu chế xuất Tân Thuận, Quận 7, TP. Hồ Chí Minh',
         1,
         'ACTIVE'
       )
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         address = VALUES(address),
         status = 'ACTIVE'`,
    );

    const [whRows] = await conn.execute('SELECT id FROM warehouses WHERE code = ?', ['WH-HCM-01']);
    const warehouseId = whRows[0].id;

    const seedItems = [
      { sku: 'CH-CHEM-FLOOR-1L', initialQty: 50, reorderLevel: 10 },
      { sku: 'CH-CHEM-GLASS-500ML', initialQty: 60, reorderLevel: 12 },
      { sku: 'CH-TOOL-MOP-360', initialQty: 25, reorderLevel: 5 },
      { sku: 'CH-TOOL-MICRO-SET5', initialQty: 80, reorderLevel: 15 },
      { sku: 'CH-CHEM-MULTI-500ML', initialQty: 42, reorderLevel: 8 },
      { sku: 'CH-CHEM-DISINFECT-1L', initialQty: 34, reorderLevel: 8 },
      { sku: 'CH-TOOL-BRUSH-SET3', initialQty: 28, reorderLevel: 6 },
      { sku: 'CH-TOOL-SQUEEGEE-45', initialQty: 18, reorderLevel: 5 },
      { sku: 'CH-FRESH-ROOM-250ML', initialQty: 46, reorderLevel: 10 },
      { sku: 'CH-FRESH-REFILL-500ML', initialQty: 30, reorderLevel: 8 },
      { sku: 'CH-TOOL-GLOVE-L', initialQty: 120, reorderLevel: 24 },
      { sku: 'CH-CHEM-TOILET-700ML', initialQty: 55, reorderLevel: 12 },
    ];

    for (const [index, item] of seedItems.entries()) {
      // Products and their default variants are inserted in this deterministic
      // order by the product seed. Do not read cleanhome_product here because
      // database isolation between service accounts is intentional.
      const productId = index + 1;
      const variantId = index + 1;
      await conn.execute(
        `INSERT INTO inventory_items (
           warehouse_id, product_id, variant_id, sku, on_hand_qty, reserved_qty, reorder_level
         )
         VALUES (?, ?, ?, ?, 0, 0, ?)
         ON DUPLICATE KEY UPDATE reorder_level = VALUES(reorder_level)`,
        [warehouseId, productId, variantId, item.sku, item.reorderLevel],
      );

      const idempotencyKey = `seed-initial-inbound-${item.sku}`;
      const [existingTx] = await conn.execute(
        'SELECT id FROM inventory_transactions WHERE idempotency_key = ?',
        [idempotencyKey],
      );

      if (existingTx.length === 0) {
        const [itemRows] = await conn.execute(
          'SELECT id, on_hand_qty, reserved_qty FROM inventory_items WHERE warehouse_id = ? AND sku = ? FOR UPDATE',
          [warehouseId, item.sku],
        );
        const invItem = itemRows[0];
        const beforeOnHand = Number(invItem.on_hand_qty);
        const afterOnHand = beforeOnHand + item.initialQty;
        const reserved = Number(invItem.reserved_qty);

        await conn.execute(
          'UPDATE inventory_items SET on_hand_qty = ?, version = version + 1 WHERE id = ?',
          [afterOnHand, invItem.id],
        );

        const txCode = `ITX-SEED-${item.sku}`;
        const [txResult] = await conn.execute(
          `INSERT INTO inventory_transactions (
             transaction_code, idempotency_key, warehouse_id, transaction_type,
             reference_type, reference_id, actor_user_id, note
           )
           VALUES (?, ?, ?, 'INBOUND', 'INITIAL_SEED', ?, 1, 'Nhập kho đầu kỳ CleanHome')`,
          [txCode, idempotencyKey, warehouseId, item.sku],
        );

        await conn.execute(
          `INSERT INTO stock_movements (
             inventory_transaction_id, inventory_item_id, movement_type,
             quantity, on_hand_before, on_hand_after, reserved_before, reserved_after
           )
           VALUES (?, ?, 'INBOUND', ?, ?, ?, ?, ?)`,
          [
            txResult.insertId,
            invItem.id,
            item.initialQty,
            beforeOnHand,
            afterOnHand,
            reserved,
            reserved,
          ],
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
