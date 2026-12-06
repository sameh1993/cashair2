const db = require('../config/db');

class Stock {
  static async applyCount({ notes, items, userId }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const docNumber = `SC-${Date.now().toString(36).toUpperCase()}`;
      const [movement] = await conn.query("INSERT INTO stock_movements (type,document_number,notes,created_by) VALUES ('adjustment',?,?,?)", [docNumber, notes || 'جرد مخزن', userId]);
      for (const item of items) {
        const [[product]] = await conn.query('SELECT id,name,stock,cost_price,price FROM products WHERE id=? AND active=1 FOR UPDATE', [Number(item.product_id)]);
        if (!product) throw Object.assign(new Error('أحد الأصناف غير موجود أو غير نشط'), { status: 400 });
        const difference = Number(item.actual_quantity) - Number(product.stock);
        const unitPrice = Number(product.cost_price) || Number(product.price) || 0;
        await conn.query('INSERT INTO stock_movement_items (movement_id,product_id,product_name,quantity,unit_price,total) VALUES (?,?,?,?,?,?)',
          [movement.insertId,product.id,product.name,Math.abs(difference),unitPrice,Math.abs(difference)*unitPrice]);
        await conn.query('UPDATE products SET stock=? WHERE id=?', [Number(item.actual_quantity),product.id]);
      }
      await conn.commit();
      return docNumber;
    } catch (error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }

  static async createPurchase({ supplierName, paidAmount, notes, items, userId }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const docNumber = `PO-${Date.now().toString(36).toUpperCase()}`;
      const [movement] = await conn.query("INSERT INTO stock_movements (type,document_number,supplier_name,paid_amount,notes,created_by) VALUES ('purchase',?,?,?,?,?)", [docNumber,supplierName || null,paidAmount,notes || null,userId]);
      for (const item of items) {
        const qty = Number(item.quantity) || 0, price = Number(item.unit_price) || 0;
        if (qty <= 0) continue;
        await conn.query('INSERT INTO stock_movement_items (movement_id,product_id,product_name,quantity,unit_price,total) VALUES (?,?,?,?,?,?)', [movement.insertId,item.product_id,item.product_name,qty,price,qty*price]);
        await conn.query('UPDATE products SET stock=stock+?,price=GREATEST(?,price) WHERE id=?', [qty,price,item.product_id]);
      }
      await conn.commit(); return docNumber;
    } catch (error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }

  static async createSupplierReturn({ supplierName, notes, items, userId }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const docNumber = `RT-${Date.now().toString(36).toUpperCase()}`;
      const [movement] = await conn.query("INSERT INTO stock_movements (type,document_number,supplier_name,notes,created_by) VALUES ('return_to_supplier',?,?,?,?)", [docNumber,supplierName || null,notes || null,userId]);
      for (const item of items) {
        const qty = Number(item.quantity) || 0, price = Number(item.unit_price) || 0;
        if (qty <= 0) continue;
        await conn.query('INSERT INTO stock_movement_items (movement_id,product_id,product_name,quantity,unit_price,total) VALUES (?,?,?,?,?,?)', [movement.insertId,item.product_id,item.product_name,qty,price,qty*price]);
        await conn.query('UPDATE products SET stock=GREATEST(0,stock-?) WHERE id=?', [qty,item.product_id]);
      }
      await conn.commit(); return docNumber;
    } catch (error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }

  static async getMovements(productId) {
    const [[product]] = await db.query('SELECT id,name,stock,price,min_quantity FROM products WHERE id=? AND active=1', [productId]);
    if (!product) return null;
    const [stockMoves] = await db.query(`SELECT sm.id,sm.type,sm.document_number,sm.supplier_name,sm.notes,sm.created_at,smi.quantity,smi.unit_price,smi.total FROM stock_movements sm JOIN stock_movement_items smi ON smi.movement_id=sm.id WHERE smi.product_id=? ORDER BY sm.created_at DESC`, [productId]);
    const [salesMoves] = await db.query(`SELECT i.id,'sale' AS type,i.invoice_number AS document_number,NULL AS supplier_name,i.notes,i.created_at,ii.quantity,ii.unit_price,ii.subtotal AS total FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id WHERE ii.product_id=? ORDER BY i.created_at DESC`, [productId]);
    const movements = [...stockMoves,...salesMoves].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    return { product, movements, stats: {
      total_purchased: stockMoves.filter(m=>m.type==='purchase').reduce((s,m)=>s+Number(m.quantity),0),
      total_returned: stockMoves.filter(m=>m.type==='return_to_supplier').reduce((s,m)=>s+Number(m.quantity),0),
      total_sold: salesMoves.reduce((s,m)=>s+Number(m.quantity),0), current_stock:Number(product.stock)
    }};
  }

  static async getReport() {
    const [products] = await db.query('SELECT id,name,barcode,category,price,cost_price,stock,unit,min_quantity FROM products WHERE active=1 ORDER BY stock ASC,name ASC');
    const [recentMovements] = await db.query(`SELECT sm.id,sm.type,sm.document_number,sm.supplier_name,sm.created_at,smi.product_name,smi.quantity FROM stock_movements sm JOIN stock_movement_items smi ON smi.movement_id=sm.id ORDER BY sm.created_at DESC LIMIT 50`);
    const lowStock = products.filter(p=>Number(p.stock)<=Number(p.min_quantity||5));
    const outOfStock = products.filter(p=>Number(p.stock)<=0);

    const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;
    const roundQty = (value) => Math.round((Number(value) || 0) * 1000) / 1000;
    const categoryMap = new Map();
    const skippedCategories = new Set(['عام', 'غير مصنف']);
    for (const product of products) {
      const category = String(product.category || '').trim() || 'غير مصنف';
      if (skippedCategories.has(category)) continue;
      const entry = categoryMap.get(category) || {
        category,
        products_count: 0,
        total_units: 0,
        cost_value: 0,
        retail_value: 0,
        low_stock_count: 0,
        out_of_stock_count: 0
      };
      const stock = Math.max(0, Number(product.stock) || 0);
      const cost = Number(product.cost_price) || Number(product.price) || 0;
      const price = Number(product.price) || 0;
      const min = Number(product.min_quantity || 5);
      entry.products_count += 1;
      entry.total_units += stock;
      entry.cost_value += stock * cost;
      entry.retail_value += stock * price;
      if (stock <= 0) entry.out_of_stock_count += 1;
      else if (stock <= min) entry.low_stock_count += 1;
      categoryMap.set(category, entry);
    }
    const categories = Array.from(categoryMap.values())
      .map((entry) => ({
        ...entry,
        total_units: roundQty(entry.total_units),
        cost_value: roundMoney(entry.cost_value),
        retail_value: roundMoney(entry.retail_value)
      }))
      .sort((a, b) => b.cost_value - a.cost_value || a.category.localeCompare(b.category, 'ar'));

    return { products, low_stock:lowStock, out_of_stock:outOfStock, recent_movements:recentMovements, categories,
      stats:{ total_products:products.length,total_items:products.reduce((s,p)=>s+Math.max(0,Number(p.stock)),0),
        total_stock_value:products.reduce((s,p)=>s+Number(p.stock)* (Number(p.cost_price)||Number(p.price)),0),
        low_stock_count:lowStock.length,out_of_stock_count:outOfStock.length,categories_count:categories.length } };
  }

  static async listDocuments() {
    const [rows] = await db.query('SELECT sm.*,u.full_name AS created_by_name FROM stock_movements sm LEFT JOIN users u ON u.id=sm.created_by ORDER BY sm.created_at DESC LIMIT 100');
    const docs = [];
    for (const row of rows) {
      const [items] = await db.query('SELECT * FROM stock_movement_items WHERE movement_id=?', [row.id]);
      docs.push({ ...row, items });
    }
    return docs;
  }

  static async findDocument(id) {
    const [[document]] = await db.query('SELECT sm.*,u.full_name AS created_by_name FROM stock_movements sm LEFT JOIN users u ON u.id=sm.created_by WHERE sm.id=?', [id]);
    if (!document) return null;
    const [items] = await db.query('SELECT * FROM stock_movement_items WHERE movement_id=? ORDER BY id', [id]);
    return { ...document, items };
  }
}

module.exports = Stock;
