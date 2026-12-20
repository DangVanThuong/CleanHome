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
      { productId: 1, variantId: 1, sku: 'CH-CHEM-FLOOR-1L', initialQty: 50, reorderLevel: 10 },
      { productId: 2, variantId: 2, sku: 'CH-CHEM-GLASS-500ML', initialQty: 60, reorderLevel: 12 },
      { productId: 3, variantId: 3, sku: 'CH-TOOL-MOP-360', initialQty: 25, reorderLevel: 5 },
      { productId: 4, variantId: 4, sku: 'CH-TOOL-MICRO-SET5', initialQty: 80, reorderLevel: 15 },
    ];

    for (const item of seedItems) {
      await conn.execute(
        `INSERT INTO inventory_items (
           warehouse_id, product_id, variant_id, sku, on_hand_qty, reserved_qty, reorder_level
         )
         VALUES (?, ?, ?, ?, 0, 0, ?)
         ON DUPLICATE KEY UPDATE reorder_level = VALUES(reorder_level)`,
        [warehouseId, item.productId, item.variantId, item.sku, item.reorderLevel],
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
           VALUES (?, ?, ?, 'INBOUND', 'INITIAL_SEED', ?, 1, 'Nhập kho khởi tạo dữ liệu mẫu')`,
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
