const db = require('../config/db');
const Invoice = require('./Invoice');
const Inventory = require('./Inventory');

const STATUSES = ['preparing', 'delivered', 'settled'];

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

class Delivery {
  static async productCatalog() {
    const [rows] = await db.query(
      'SELECT id, name, barcode, price, stock FROM products WHERE active = 1 ORDER BY name'
    );
    return rows;
  }

  static async customerCatalog() {
    const [rows] = await db.query(
      'SELECT id, name, phone, address FROM customers WHERE active = 1 AND id <> 1 ORDER BY name'
    );
    return rows;
  }

  static async list({ status = '', q = '', from = '', to = '' } = {}) {
    const where = ["i.order_type = 'delivery'"];
    const params = [];

    if (STATUSES.includes(status)) {
      where.push('i.delivery_status = ?');
      params.push(status);
    }
    if (q) {
      where.push('(i.invoice_number LIKE ? OR i.customer_name LIKE ? OR i.customer_phone LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    if (from) {
      where.push('DATE(i.created_at) >= ?');
      params.push(from);
    }
    if (to) {
      where.push('DATE(i.created_at) <= ?');
      params.push(to);
    }

    const [rows] = await db.query(
      `SELECT i.*, GREATEST(i.net_total - i.paid_amount, 0) AS remaining
       FROM invoices i
       WHERE ${where.join(' AND ')}
       ORDER BY i.created_at DESC
       LIMIT 300`,
      params
    );
    return rows;
  }

  static async stats() {
    const [[row]] = await db.query(`
      SELECT COUNT(*) AS total_orders,
             COALESCE(SUM(i.delivery_status = 'preparing'), 0) AS preparing_orders,
             COALESCE(SUM(i.delivery_status = 'delivered'), 0) AS delivered_orders,
             COALESCE(SUM(i.delivery_status = 'settled'), 0) AS settled_orders,
             COALESCE(SUM(i.net_total), 0) AS total_amount,
             COALESCE(SUM(i.paid_amount), 0) AS paid_amount,
             COALESCE(SUM(GREATEST(i.net_total - i.paid_amount, 0)), 0) AS remaining_amount
      FROM invoices i
      WHERE i.order_type = 'delivery'
    `);
    return row;
  }

  static async findDetail(id) {
    const [[order]] = await db.query(
      `SELECT i.*, GREATEST(i.net_total - i.paid_amount, 0) AS remaining
       FROM invoices i
       WHERE i.id = ? AND i.order_type = 'delivery'`,
      [id]
    );
    if (!order) return null;

    const [items] = await db.query('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id', [id]);
    const [payments] = await db.query(
      `SELECT dp.*, u.full_name AS created_by_name
       FROM delivery_payments dp
       LEFT JOIN users u ON u.id = dp.created_by
       WHERE dp.invoice_id = ?
       ORDER BY dp.created_at ASC, dp.id ASC`,
      [id]
    );

    const [returnableRows] = await db.query(
      `SELECT ii.product_id,
              MAX(ii.product_name) AS product_name,
              SUM(ii.quantity) AS quantity,
              SUM(ii.subtotal) AS subtotal,
              SUM(ii.subtotal) / NULLIF(SUM(ii.quantity), 0) AS unit_price
       FROM invoice_items ii
       WHERE ii.invoice_id = ? AND ii.product_id IS NOT NULL
       GROUP BY ii.product_id
       ORDER BY MIN(ii.id)`,
      [id]
    );
    const [returnedRows] = await db.query(
      `SELECT ri.product_id, SUM(ri.quantity) AS returned_qty
       FROM return_invoice_items ri
       JOIN return_invoices r ON r.id = ri.return_invoice_id
       WHERE r.original_invoice_id = ?
       GROUP BY ri.product_id`,
      [id]
    );
    const returnedMap = new Map(returnedRows.map((row) => [Number(row.product_id), Number(row.returned_qty)]));
    const returnableItems = returnableRows
      .map((item) => {
        const returned = returnedMap.get(Number(item.product_id)) || 0;
        return {
          product_id: Number(item.product_id),
          product_name: item.product_name,
          quantity: Number(item.quantity),
          unit_price: roundMoney(item.unit_price),
          subtotal: roundMoney(item.subtotal),
          already_returned: returned,
          available_to_return: Math.max(0, Number(item.quantity) - returned)
        };
      })
      .filter((item) => item.available_to_return > 0);

    const [returns] = await db.query(
      `SELECT r.*, u.full_name AS created_by_name
       FROM return_invoices r
       LEFT JOIN users u ON u.id = r.created_by
       WHERE r.original_invoice_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
      [id]
    );

    const [[pinSetting]] = await db.query("SELECT `value` FROM settings WHERE `key` = 'return_pin' LIMIT 1");

    return {
      ...order,
      items,
      payments,
      returnableItems,
      returns,
      returnPinRequired: Boolean(pinSetting?.value)
    };
  }

  static async create({
    invoiceNumber, items, manufacturingCost = 0, deliveryFee = 0, discount = 0,
    paidAmount = 0, paymentMethod = 'cash', customerId = null,
    customerName, customerPhone, customerAddress, notes, userId
  }) {
    const itemsTotal = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0);
    const total = roundMoney(itemsTotal + Number(manufacturingCost) + Number(deliveryFee));
    const netTotal = roundMoney(Math.max(0, total - Number(discount)));
    const paid = roundMoney(Math.min(Math.max(0, Number(paidAmount)), netTotal));

    const invoice = await Invoice.create({
      invoiceNumber,
      userId,
      data: {
        items,
        discount: roundMoney(discount),
        paymentMethod,
        notes: notes || 'طلب دليفرى',
        total,
        netTotal,
        paidAmount: paid,
        changeAmount: 0,
        customerId: customerId || null,
        customerName: customerName || null,
        customerPhone: customerPhone || null,
        customerAddress: customerAddress || null,
        orderType: 'delivery',
        manufacturingCost: roundMoney(manufacturingCost),
        deliveryFee: roundMoney(deliveryFee),
        deliveryStatus: 'preparing'
      }
    });

    return this.findDetail(invoice.id);
  }

  static async collectPayment({ id, amount, method = 'cash', notes = '', userId, markDelivered = true }) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[order]] = await connection.query(
        `SELECT id, net_total, paid_amount, delivery_status
         FROM invoices WHERE id = ? AND order_type = 'delivery' FOR UPDATE`,
        [id]
      );
      if (!order) {
        const error = new Error('طلب الدليفرى غير موجود');
        error.status = 404;
        throw error;
      }
      if (order.delivery_status === 'settled') {
        const error = new Error('الطلب تمت تسويته وإغلاقه');
        error.status = 400;
        throw error;
      }

      const remaining = roundMoney(Number(order.net_total) - Number(order.paid_amount));
      const value = roundMoney(amount);
      if (!(value > 0) || value > remaining + 0.005) {
        const error = new Error(`المبلغ غير صالح. المتبقي ${remaining.toFixed(2)} ج.م`);
        error.status = 400;
        throw error;
      }

      await connection.query(
        `INSERT INTO delivery_payments (invoice_id, amount, payment_method, notes, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [id, value, method, notes || null, userId]
      );

      const deliveryStatus = markDelivered ? 'delivered' : order.delivery_status;
      const isFullyPaid = remaining - value <= 0.005;
      const nextStatus = deliveryStatus === 'delivered' && isFullyPaid ? 'settled' : deliveryStatus;
      await connection.query(
        `UPDATE invoices
         SET paid_amount = paid_amount + ?,
             delivery_status = ?,
             delivered_at = IF(? IN ('delivered', 'settled'), COALESCE(delivered_at, NOW()), delivered_at),
             settled_at = IF(? = 'settled', NOW(), NULL)
         WHERE id = ?`,
        [value, nextStatus, nextStatus, nextStatus, id]
      );

      await connection.commit();
      return { paid: value, remaining: roundMoney(remaining - value), status: nextStatus };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async updateStatus({ id, status }) {
    if (!STATUSES.includes(status)) {
      const error = new Error('حالة الطلب غير صالحة');
      error.status = 400;
      throw error;
    }
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[order]] = await connection.query(
        `SELECT id, net_total, paid_amount, delivery_status
         FROM invoices WHERE id = ? AND order_type = 'delivery' FOR UPDATE`,
        [id]
      );
      if (!order) {
        const error = new Error('طلب الدليفرى غير موجود');
        error.status = 404;
        throw error;
      }
      if (order.delivery_status === 'settled') {
        const error = new Error('الطلب تمت تسويته وإغلاقه ولا يمكن تغيير حالته');
        error.status = 400;
        throw error;
      }
      if (status === 'settled') {
        const remaining = roundMoney(Number(order.net_total) - Number(order.paid_amount));
        if (order.delivery_status !== 'delivered' || remaining > 0.005) {
          const error = new Error('لا يمكن تسوية وإغلاق الطلب قبل تسليمه وسداد كامل المبلغ');
          error.status = 400;
          throw error;
        }
      }

      const remaining = roundMoney(Number(order.net_total) - Number(order.paid_amount));
      const nextStatus = status === 'delivered' && remaining <= 0.005 ? 'settled' : status;

      await connection.query(
        `UPDATE invoices
         SET delivery_status = ?,
             delivered_at = IF(? IN ('delivered', 'settled'), COALESCE(delivered_at, NOW()), NULL),
             settled_at = IF(? = 'settled', NOW(), NULL)
         WHERE id = ?`,
        [nextStatus, nextStatus, nextStatus, id]
      );
      await connection.commit();
      return { id: Number(id), status: nextStatus };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async addItems({ id, items, userId }) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[order]] = await connection.query(
        `SELECT id, invoice_number, delivery_status
         FROM invoices WHERE id = ? AND order_type = 'delivery' FOR UPDATE`,
        [id]
      );
      if (!order) {
        const error = new Error('طلب الدليفرى غير موجود');
        error.status = 404;
        throw error;
      }
      if (order.delivery_status === 'settled') {
        const error = new Error('لا يمكن إضافة أصناف إلى طلب تمت تسويته وإغلاقه');
        error.status = 400;
        throw error;
      }

      const added = [];
      for (const raw of items) {
        const productId = Number(raw.product_id);
        const quantity = Number(raw.quantity);
        const unitPrice = Number(raw.unit_price);
        const productName = String(raw.product_name || '').trim();

        if (!Number.isInteger(productId) || productId <= 0) {
          const error = new Error('صنف غير صالح في الإضافة');
          error.status = 400;
          throw error;
        }
        if (!Number.isFinite(quantity) || quantity <= 0) {
          const error = new Error(`كمية غير صالحة للصنف ${productName || productId}`);
          error.status = 400;
          throw error;
        }
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          const error = new Error(`سعر غير صالح للصنف ${productName || productId}`);
          error.status = 400;
          throw error;
        }

        const [[product]] = await connection.query(
          'SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE',
          [productId]
        );
        if (!product) {
          const error = new Error(`الصنف غير موجود: ${productName || productId}`);
          error.status = 400;
          throw error;
        }
        if (Number(product.stock) < quantity) {
          const error = new Error(`الكمية غير متوفرة للصنف ${product.name} (المتاح ${product.stock})`);
          error.status = 400;
          throw error;
        }

        await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, productId]);
        await connection.query(
          `INSERT INTO invoice_items (invoice_id, product_id, product_name, barcode, unit_price, quantity, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, productId, product.name, null, roundMoney(unitPrice), quantity, roundMoney(quantity * unitPrice)]
        );
        added.push({
          product_id: productId,
          product_name: product.name,
          quantity,
          unit_price: roundMoney(unitPrice)
        });
      }

      const addedTotal = roundMoney(added.reduce((sum, item) => sum + item.quantity * item.unit_price, 0));
      await connection.query(
        `UPDATE invoices
         SET total = total + ?,
             net_total = net_total + ?,
             items_count = COALESCE(items_count, 0) + ?
         WHERE id = ?`,
        [addedTotal, addedTotal, added.length, id]
      );

      await Inventory.recordMovement(connection, {
        type: 'sale',
        invoiceId: id,
        items: added,
        notes: `إضافة أصناف لطلب دليفرى ${order.invoice_number}`,
        createdBy: userId
      });

      await connection.commit();
      return this.findDetail(id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async returnItems({ id, items, reason = '', pin, userId }) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const [[pinSetting]] = await connection.query(
        "SELECT `value` FROM settings WHERE `key` = 'return_pin' LIMIT 1"
      );
      if (pinSetting?.value && String(pin ?? '') !== String(pinSetting.value)) {
        const error = new Error('الرقم السري للمرتجع غير صحيح');
        error.status = 403;
        throw error;
      }

      const [[order]] = await connection.query(
        `SELECT id, invoice_number, customer_id, customer_name, total, net_total,
                paid_amount, payment_method, delivery_status
         FROM invoices WHERE id = ? AND order_type = 'delivery' FOR UPDATE`,
        [id]
      );
      if (!order) {
        const error = new Error('طلب الدليفرى غير موجود');
        error.status = 404;
        throw error;
      }
      if (order.delivery_status === 'settled') {
        const error = new Error('لا يمكن تسجيل مرتجع على طلب تمت تسويته وإغلاقه');
        error.status = 400;
        throw error;
      }

      const validated = [];
      for (const raw of items) {
        const productId = Number(raw.product_id);
        const quantity = Number(raw.quantity);
        if (!Number.isInteger(productId) || productId <= 0) {
          const error = new Error('صنف غير صالح في المرتجع');
          error.status = 400;
          throw error;
        }
        if (!Number.isFinite(quantity) || quantity <= 0) {
          const error = new Error('كمية المرتجع غير صالحة');
          error.status = 400;
          throw error;
        }

        const [[original]] = await connection.query(
          `SELECT COALESCE(SUM(quantity), 0) AS quantity,
                  COALESCE(SUM(subtotal), 0) AS subtotal,
                  MAX(product_name) AS product_name
           FROM invoice_items
           WHERE invoice_id = ? AND product_id = ?`,
          [id, productId]
        );
        const [[previous]] = await connection.query(
          `SELECT COALESCE(SUM(ri.quantity), 0) AS returned
           FROM return_invoice_items ri
           JOIN return_invoices r ON r.id = ri.return_invoice_id
           WHERE r.original_invoice_id = ? AND ri.product_id = ?`,
          [id, productId]
        );

        const totalQuantity = Number(original.quantity);
        if (!(totalQuantity > 0)) {
          const error = new Error('الصنف غير موجود في هذا الطلب');
          error.status = 400;
          throw error;
        }
        const available = totalQuantity - Number(previous.returned);
        if (quantity > available + 0.0005) {
          const error = new Error(`كمية المرتجع للصنف "${original.product_name}" تتجاوز المتاح (${available})`);
          error.status = 400;
          throw error;
        }

        const unitPrice = roundMoney(Number(original.subtotal) / totalQuantity);
        validated.push({
          product_id: productId,
          product_name: original.product_name || 'صنف',
          quantity,
          unit_price: unitPrice,
          total: roundMoney(quantity * unitPrice)
        });
      }

      const totalRefund = roundMoney(validated.reduce((sum, item) => sum + item.total, 0));

      const [returnResult] = await connection.query(
        `INSERT INTO return_invoices
           (original_invoice_id, customer_id, customer_name, total_refund, reason, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, order.customer_id || 1, order.customer_name || 'عميل دليفرى', totalRefund, String(reason || '').trim(), userId]
      );

      for (const item of validated) {
        await connection.query(
          `INSERT INTO return_invoice_items
             (return_invoice_id, product_id, product_name, quantity, unit_price, total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [returnResult.insertId, item.product_id, item.product_name, item.quantity, item.unit_price, item.total]
        );
        await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
      }

      const newTotal = Math.max(0, roundMoney(Number(order.total) - totalRefund));
      const newNet = Math.max(0, roundMoney(Number(order.net_total) - totalRefund));
      const oldPaid = roundMoney(order.paid_amount);
      const newPaid = Math.min(oldPaid, newNet);
      const refunded = roundMoney(oldPaid - newPaid);

      await connection.query(
        'UPDATE invoices SET total = ?, net_total = ?, paid_amount = ?, change_amount = 0 WHERE id = ?',
        [newTotal, newNet, newPaid, id]
      );

      if (refunded > 0) {
        await connection.query(
          `INSERT INTO delivery_payments (invoice_id, amount, payment_method, notes, created_by)
           VALUES (?, ?, ?, ?, ?)`,
          [id, -refunded, order.payment_method || 'cash', `مرتجع أصناف${reason ? ' - ' + reason : ''}`, userId]
        );
      }

      await Inventory.recordMovement(connection, {
        type: 'sale_reversal',
        invoiceId: id,
        items: validated,
        notes: `مرتجع أصناف من طلب دليفرى ${order.invoice_number}`,
        createdBy: userId
      });

      await connection.commit();
      return {
        return_invoice_id: returnResult.insertId,
        total_refund: totalRefund,
        refunded,
        remaining: roundMoney(newNet - newPaid)
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async remove({ id, userId, admin }) {
    const [[order]] = await db.query(
      'SELECT id, order_type, delivery_status FROM invoices WHERE id = ?',
      [id]
    );
    if (!order || order.order_type !== 'delivery') {
      const error = new Error('طلب الدليفرى غير موجود');
      error.status = 404;
      throw error;
    }
    if (order.delivery_status === 'settled') {
      const error = new Error('لا يمكن إلغاء طلب تمت تسويته وإغلاقه');
      error.status = 400;
      throw error;
    }
    const [[returns]] = await db.query(
      'SELECT COUNT(*) AS total FROM return_invoices WHERE original_invoice_id = ?',
      [id]
    );
    if (Number(returns?.total) > 0) {
      const error = new Error('لا يمكن إلغاء طلب عليه مرتجعات. استخدم مرتجع الأصناف بدلًا من الإلغاء.');
      error.status = 400;
      throw error;
    }
    return Invoice.delete(id, { userId, admin });
  }
}

module.exports = Delivery;
