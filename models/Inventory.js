class Inventory {
  static roundQty(value) { const n=Number(value); return Math.round(((Number.isFinite(n)?n:0)+Number.EPSILON)*1000)/1000; }
  static roundMoney(value) { const n=Number(value); return Math.round(((Number.isFinite(n)?n:0)+Number.EPSILON)*100)/100; }
  static async createStockDocument(conn, opts) {
    for (const item of opts.items) {
      const qtyChange = ['invoice_sale','adjustment_out'].includes(opts.documentType) ? -Math.abs(item.quantity) : Math.abs(item.quantity);
      await conn.query('UPDATE products SET stock=GREATEST(0,stock+?) WHERE id=?', [qtyChange,item.product_id]);
    }
    return { id:null };
  }
  static async recordMovement(conn, opts) {
    const docNo = opts.invoiceId ? `INV-${opts.invoiceId}` : null;
    const [movement] = await conn.query(`INSERT INTO stock_movements (type,document_number,invoice_id,notes,created_by) VALUES (?,?,?,?,?)`,
      [opts.type,docNo,opts.invoiceId || null,opts.notes || '',opts.createdBy]);
    for (const item of opts.items) await conn.query(`INSERT INTO stock_movement_items (movement_id,product_id,product_name,quantity,unit_price,total) VALUES (?,?,?,?,?,?)`,
      [movement.insertId,item.product_id,item.product_name,item.quantity,item.unit_price || 0,(item.quantity || 0)*(item.unit_price || 0)]);
    return movement.insertId;
  }
  static async replaceReferenceDocument(conn, opts) {
    const oldId = opts.oldDocumentId || opts.referenceId;
    const oldItems = [];
    if (oldId) {
      const [items] = await conn.query('SELECT product_id,COALESCE(product_name,"") AS product_name,quantity,unit_price FROM invoice_items WHERE invoice_id=?', [oldId]);
      for (const item of items) { await conn.query('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity,item.product_id]); oldItems.push(item); }
    }
    if (opts.items) for (const item of opts.items) {
      const [[product]] = await conn.query('SELECT stock FROM products WHERE id=? FOR UPDATE', [item.product_id]);
      if (!product) throw new Error(`PRODUCT_NOT_FOUND:${item.product_name}`);
      if (product.stock < item.quantity) throw new Error(`INSUFFICIENT_STOCK:${item.product_name} (المتوفر ${product.stock}, المطلوب ${item.quantity})`);
      await conn.query('UPDATE products SET stock=stock-? WHERE id=?', [item.quantity,item.product_id]);
    }
    return oldItems;
  }
  static async reverseDocument(conn, invoiceId) {
    const [[ret]] = await conn.query('SELECT COUNT(*) AS cnt FROM return_invoices WHERE original_invoice_id=?', [invoiceId]);
    if (ret?.cnt > 0) throw new Error(`لا يمكن حذف الفاتورة رقم ${invoiceId} لأن لها مرتجعات مسجلة`);
    const [items] = await conn.query('SELECT product_id,COALESCE(product_name,"") AS product_name,quantity,unit_price FROM invoice_items WHERE invoice_id=?', [invoiceId]);
    for (const item of items) await conn.query('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity,item.product_id]);
    return items;
  }
}

module.exports = Inventory;
