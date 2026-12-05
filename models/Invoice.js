const db = require('../config/db');
const Inventory = require('./Inventory');

class Invoice {
  static async returnSource(id) {
    const [[invoice]] = await db.query(`SELECT inv.*, c.name AS customer_name FROM invoices inv LEFT JOIN customers c ON c.id=inv.customer_id WHERE inv.id=?`, [id]);
    if (!invoice) return null;
    const [items] = await db.query(`SELECT ii.*, p.name AS product_name FROM invoice_items ii LEFT JOIN products p ON p.id=ii.product_id WHERE ii.invoice_id=?`, [id]);
    const [previous] = await db.query(`SELECT ri.product_id,SUM(ri.quantity) AS returned_qty FROM return_invoice_items ri JOIN return_invoices r ON r.id=ri.return_invoice_id WHERE r.original_invoice_id=? GROUP BY ri.product_id`, [id]);
    const returned = Object.fromEntries(previous.map(row => [row.product_id, Number(row.returned_qty)]));
    return { invoice, items: items.map(item => ({ ...item, already_returned: returned[item.product_id] || 0, available_to_return: Number(item.quantity) - (returned[item.product_id] || 0) })) };
  }

  static async verifyReturnPin(pin) {
    const [[setting]] = await db.query('SELECT `value` FROM settings WHERE `key`=?', ['return_pin']);
    return !setting?.value || String(pin ?? '') === String(setting.value);
  }

  static async createReturn({ originalInvoiceId, items, addItems = [], reason, pin, userId }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[setting]] = await conn.query('SELECT `value` FROM settings WHERE `key`=? FOR UPDATE', ['return_pin']);
      if (setting?.value && String(pin ?? '') !== String(setting.value)) { const error = new Error('الرقم السري غير صحيح'); error.status = 403; throw error; }
      const [[invoice]] = await conn.query('SELECT * FROM invoices WHERE id=? FOR UPDATE', [originalInvoiceId]);
      if (!invoice) { const error = new Error('الفاتورة الأصلية غير موجودة'); error.status = 404; throw error; }

      const additions = Array.isArray(addItems) ? addItems : [];
      if (additions.length && invoice.order_type === 'delivery') {
        const error = new Error('طلبات الدليفرى تُعدَّل من قسم الدليفرى');
        error.status = 400;
        throw error;
      }

      const validated = [];
      for (const item of items) {
        const [[original]] = await conn.query('SELECT quantity FROM invoice_items WHERE invoice_id=? AND product_id=? FOR UPDATE', [originalInvoiceId, item.product_id]);
        if (!original) { const error = new Error(`الصنف ${item.product_name} غير موجود في الفاتورة الأصلية`); error.status = 400; throw error; }
        const [[previous]] = await conn.query(`SELECT COALESCE(SUM(ri.quantity),0) AS returned FROM return_invoice_items ri JOIN return_invoices r ON r.id=ri.return_invoice_id WHERE r.original_invoice_id=? AND ri.product_id=?`, [originalInvoiceId, item.product_id]);
        const available = Number(original.quantity) - Number(previous.returned);
        if (item.quantity > available) { const error = new Error(`كمية مرتجع الصنف "${item.product_name}" تتجاوز المتاح (${available})`); error.status = 400; throw error; }
        validated.push({ ...item, product_name: item.product_name || 'صنف', total: item.quantity * item.unit_price });
      }
      const totalRefund = validated.reduce((sum, item) => sum + item.total, 0);
      const [result] = await conn.query(`INSERT INTO return_invoices (original_invoice_id,customer_id,customer_name,total_refund,reason,created_by) VALUES (?,?,?,?,?,?)`, [originalInvoiceId, invoice.customer_id || 1, invoice.customer_name || 'عميل نقدي', totalRefund, reason || '', userId]);
      for (const item of validated) {
        await conn.query(`INSERT INTO return_invoice_items (return_invoice_id,product_id,product_name,quantity,unit_price,total) VALUES (?,?,?,?,?,?)`, [result.insertId, item.product_id, item.product_name, item.quantity, item.unit_price, item.total]);
        await conn.query('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity, item.product_id]);
      }

      let totalAdded = 0;
      if (additions.length) {
        const movementItems = [];
        for (const raw of additions) {
          const productId = Number(raw.product_id);
          const quantity = Number(raw.quantity);
          const unitPrice = Number(raw.unit_price);
          if (!Number.isInteger(productId) || productId <= 0) { const error = new Error('صنف الإضافة غير صالح'); error.status = 400; throw error; }
          if (!Number.isFinite(quantity) || quantity <= 0) { const error = new Error('كمية الصنف المضاف غير صالحة'); error.status = 400; throw error; }
          if (!Number.isFinite(unitPrice) || unitPrice < 0) { const error = new Error('سعر الصنف المضاف غير صالح'); error.status = 400; throw error; }

          const [[product]] = await conn.query('SELECT id,name,barcode,stock FROM products WHERE id=? FOR UPDATE', [productId]);
          if (!product) { const error = new Error('الصنف المضاف غير موجود'); error.status = 400; throw error; }
          if (Number(product.stock) < quantity) { const error = new Error(`الكمية المتاحة من "${product.name}" هي ${product.stock}`); error.status = 400; throw error; }

          const subtotal = Inventory.roundMoney(quantity * unitPrice);
          await conn.query(`INSERT INTO invoice_items (invoice_id,product_id,product_name,barcode,unit_price,quantity,subtotal) VALUES (?,?,?,?,?,?,?)`,
            [originalInvoiceId, productId, product.name, product.barcode || null, unitPrice, quantity, subtotal]);
          await conn.query('UPDATE products SET stock=stock-? WHERE id=?', [quantity, productId]);

          totalAdded += subtotal;
          movementItems.push({ product_id: productId, product_name: product.name, quantity, unit_price: unitPrice });
        }

        totalAdded = Inventory.roundMoney(totalAdded);
        const newTotal = Inventory.roundMoney(Number(invoice.total) + totalAdded);
        const newNetTotal = Inventory.roundMoney(Number(invoice.net_total) + totalAdded);
        const newChangeAmount = Inventory.roundMoney(Math.max(0, Number(invoice.paid_amount) - newNetTotal));
        await conn.query('UPDATE invoices SET total=?, net_total=?, items_count=?, change_amount=? WHERE id=?',
          [newTotal, newNetTotal, Number(invoice.items_count) + additions.length, newChangeAmount, originalInvoiceId]);
        await Inventory.recordMovement(conn, {
          type: 'sale',
          invoiceId: originalInvoiceId,
          items: movementItems,
          notes: `إضافة أصناف ضمن مرتجع فاتورة ${invoice.invoice_number}`,
          createdBy: userId
        });
      }

      await conn.commit();
      return { return_invoice_id: result.insertId, total_refund: totalRefund, total_added: totalAdded };
    } catch (error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }

  static async listReturns({ from, to }) {
    const conditions = [], params = [];
    if (from) { conditions.push('DATE(r.created_at)>=?'); params.push(from); }
    if (to) { conditions.push('DATE(r.created_at)<=?'); params.push(to); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(`SELECT r.*,oi.created_at AS original_date FROM return_invoices r JOIN invoices oi ON oi.id=r.original_invoice_id ${where} ORDER BY r.created_at DESC`, params);
    return rows;
  }

  static async findReturn(id) {
    const [[record]] = await db.query('SELECT * FROM return_invoices WHERE id=?', [id]);
    if (!record) return null;
    const [items] = await db.query('SELECT * FROM return_invoice_items WHERE return_invoice_id=?', [id]);
    return { ...record, items };
  }

  static async insertItems(conn, invoiceId, items) {
    for (const item of items) await conn.query(`INSERT INTO invoice_items (invoice_id,product_id,product_name,barcode,unit_price,quantity,subtotal) VALUES (?,?,?,?,?,?,?)`,
      [invoiceId,item.product_id,item.product_name,item.barcode,item.unit_price,item.quantity,item.subtotal]);
  }
  static async deductStock(conn, items) {
    for (const item of items) {
      const [[product]] = await conn.query('SELECT stock FROM products WHERE id=? FOR UPDATE', [item.product_id]);
      if (!product) throw new Error(`PRODUCT_NOT_FOUND:${item.product_name}`);
      if (product.stock < item.quantity) throw new Error(`INSUFFICIENT_STOCK:${item.product_name} (المتوفر ${product.stock}, المطلوب ${item.quantity})`);
      await conn.query('UPDATE products SET stock=stock-? WHERE id=?', [item.quantity,item.product_id]);
    }
  }
  static stockItems(items) { return items.filter(item=>item.product_id).map(item=>({product_id:item.product_id,product_name:item.product_name,quantity:item.quantity,unit_price:item.unit_price})); }

  static async create({ invoiceNumber, data, userId }) {
    const conn=await db.getConnection();
    try {
      await conn.beginTransaction();
      const [result]=await conn.query(`INSERT INTO invoices (invoice_number,total,discount,net_total,paid_amount,change_amount,payment_method,items_count,notes,cashier_id,customer_id,customer_name,customer_phone,customer_address,order_type,manufacturing_cost,delivery_fee,delivery_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [invoiceNumber,data.total,data.discount,data.netTotal,data.paidAmount,data.changeAmount,data.paymentMethod,data.items.length,data.notes,userId,data.customerId,data.customerName,data.customerPhone,data.customerAddress,data.orderType||'local',data.manufacturingCost||0,data.deliveryFee||0,data.deliveryStatus||null]);
      const id=result.insertId;
      await this.insertItems(conn,id,data.items);
      const stockItems=this.stockItems(data.items);
      await this.deductStock(conn,stockItems);
      await Inventory.recordMovement(conn,{type:'sale',invoiceId:id,items:stockItems,notes:`فاتورة مبيعات ${invoiceNumber}`,createdBy:userId});
      if(data.orderType==='delivery' && Number(data.paidAmount)>0){
        await conn.query(`INSERT INTO delivery_payments (invoice_id,amount,payment_method,notes,created_by) VALUES (?,?,?,?,?)`,
          [id,data.paidAmount,data.paymentMethod||'cash','دفعة عند إنشاء طلب الدليفرى',userId]);
      }
      await conn.commit();
      return {id,invoice_number:invoiceNumber,net_total:data.netTotal,change_amount:data.changeAmount};
    } catch(error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }

  static async update(id,{ invoiceNumber,data,userId,admin,customerProvided }) {
    const conn=await db.getConnection();
    try {
      await conn.beginTransaction();
      const params=[id]; let sql='SELECT id,invoice_number,cashier_id,order_type FROM invoices WHERE id=?';
      if(!admin){sql+=' AND cashier_id=?';params.push(userId);} sql+=' FOR UPDATE';
      const [[invoice]]=await conn.query(sql,params);
      if(!invoice){const error=new Error('الفاتورة غير موجودة');error.status=404;throw error;}
      if(invoice.order_type==='delivery'){const error=new Error('طلبات الدليفرى تُعدَّل من قسم الدليفرى');error.status=400;throw error;}
      const oldItems=await Inventory.replaceReferenceDocument(conn,{referenceId:id,items:this.stockItems(data.items),createdBy:userId});
      const fields=['total=?','discount=?','net_total=?','paid_amount=?','change_amount=?','payment_method=?','items_count=?','notes=?'];
      const values=[data.total,data.discount,data.netTotal,data.paidAmount,data.changeAmount,data.paymentMethod,data.items.length,data.notes];
      if(customerProvided){fields.push('customer_id=?','customer_name=?','customer_phone=?','customer_address=?');values.push(data.customerId,data.customerName,data.customerPhone,data.customerAddress);}
      values.push(id);
      await conn.query(`UPDATE invoices SET ${fields.join(',')} WHERE id=?`,values);
      await conn.query('DELETE FROM invoice_items WHERE invoice_id=?',[id]);
      await this.insertItems(conn,id,data.items);
      if(oldItems?.length) await Inventory.recordMovement(conn,{type:'sale_reversal',invoiceId:id,items:oldItems,notes:`إلغاء أصناف قديمة - فاتورة ${invoice.invoice_number}`,createdBy:userId});
      await Inventory.recordMovement(conn,{type:'sale',invoiceId:id,items:this.stockItems(data.items),notes:`تحديث فاتورة ${invoice.invoice_number}`,createdBy:userId});
      await conn.commit();
      return {id,invoice_number:invoice.invoice_number,net_total:data.netTotal,change_amount:data.changeAmount};
    } catch(error){await conn.rollback();throw error;} finally{conn.release();}
  }

  static async delete(id,{userId,admin}) {
    const conn=await db.getConnection();
    try {
      await conn.beginTransaction();
      const params=[id];let sql='SELECT id,invoice_number,cashier_id,order_type,delivery_status FROM invoices WHERE id=?';if(!admin){sql+=' AND cashier_id=?';params.push(userId);}sql+=' FOR UPDATE';
      const [[invoice]]=await conn.query(sql,params);if(!invoice){const error=new Error('الفاتورة غير موجودة');error.status=404;throw error;}
      if(invoice.order_type==='delivery'&&invoice.delivery_status==='settled'){const error=new Error('لا يمكن حذف طلب دليفرى تمت تسويته وإغلاقه');error.status=400;throw error;}
      const items=await Inventory.reverseDocument(conn,id);
      await Inventory.recordMovement(conn,{type:'sale_reversal',invoiceId:id,items,notes:`حذف فاتورة ${invoice.invoice_number}`,createdBy:userId});
      await conn.query('DELETE FROM invoice_items WHERE invoice_id=?',[id]);await conn.query('DELETE FROM invoices WHERE id=?',[id]);
      await conn.commit();return invoice.invoice_number;
    }catch(error){await conn.rollback();throw error;}finally{conn.release();}
  }

  static async findPage({whereParts,params,limit,offset}) {
    const where=whereParts.length?`WHERE ${whereParts.join(' AND ')}`:'';
    const [rows]=await db.query(`SELECT i.*,u.full_name AS cashier_name FROM invoices i LEFT JOIN users u ON i.cashier_id=u.id ${where} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`,[...params,limit,offset]);
    const [[{total}]]=await db.query(`SELECT COUNT(*) AS total FROM invoices i ${where}`,params);return {rows,total};
  }
  static async todayStats(cashierId) {
    const params=[];let where='WHERE DATE(created_at)=CURDATE()';if(cashierId){where+=' AND cashier_id=?';params.push(cashierId);}
    const [[row]]=await db.query(`SELECT COUNT(*) AS invoices_count,COALESCE(SUM(net_total),0) AS total_sales,COALESCE(SUM(items_count),0) AS items_sold FROM invoices ${where}`,params);return row;
  }
  static async findDetail(id,cashierId) {
    const params=[id];let where='WHERE i.id=?';if(cashierId){where+=' AND i.cashier_id=?';params.push(cashierId);}
    const [[invoice]]=await db.query(`SELECT i.*,u.full_name AS cashier_name FROM invoices i LEFT JOIN users u ON i.cashier_id=u.id ${where}`,params);
    if(!invoice)return null;
    const [items]=await db.query('SELECT * FROM invoice_items WHERE invoice_id=?',[id]);
    const [[returnSummary]]=await db.query('SELECT COALESCE(SUM(total_refund),0) AS total_returned FROM return_invoices WHERE original_invoice_id=?',[id]);
    const [returnedItems]=await db.query('SELECT ri.product_id,COALESCE(SUM(ri.quantity),0) AS returned_qty FROM return_invoice_items ri JOIN return_invoices r ON r.id=ri.return_invoice_id WHERE r.original_invoice_id=? GROUP BY ri.product_id',[id]);
    const returnedMap=Object.fromEntries(returnedItems.map(row=>[row.product_id,Number(row.returned_qty)]));
    return {...invoice,items:items.map(item=>({...item,returned_qty:returnedMap[item.product_id]||0})),total_returned:Number(returnSummary?.total_returned||0)};
  }
}

module.exports=Invoice;
