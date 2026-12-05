const db = require('../config/db');

const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

class Dashboard {
  static async buildData({isAdmin,userId}) {
    const rows=await this.getRows({isAdmin,userId});
    const money=value=>Math.round((Number(value||0)+Number.EPSILON)*100)/100;
    const months=['يناير','فبراير','مارس','إبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    const {todayRaw,todayReturnsRaw,debts,supplier,latestDrawer,anchorDate,cashSales,accountCash,purchaseCash,cashRefunds,expensesTotal,monthlySales,monthlyReturns,topProducts}=rows;
    const opening=Number(latestDrawer?.opening_balance||0), manualIn=Number(latestDrawer?.cash_in||0),manualOut=Number(latestDrawer?.cash_out||0);
    const revenue=Number(cashSales.total)+Number(accountCash.received);
    const expenses=Number(expensesTotal.total)+Number(cashRefunds.total)+Number(accountCash.paid)+Number(purchaseCash.paid);
    const sales=Array(12).fill(0),returns=Array(12).fill(0);
    monthlySales.forEach(row=>sales[row.m-1]=Number(row.total)); monthlyReturns.forEach(row=>returns[row.m-1]=Number(row.total));
    const supplierDue=Math.max(0,Number(supplier.purchases)-Number(supplier.returned)-Number(supplier.purchase_paid)-Number(supplier.account_paid));
    return {today:{total:money(todayRaw.total),returns:money(todayReturnsRaw.total),net_total:Math.max(0,money(Number(todayRaw.total)-Number(todayReturnsRaw.total))),invoices_count:Number(todayRaw.invoices_count)||0,items:Number(todayRaw.items)||0},
      debts:{customers:money(debts.customers),suppliers:money(supplierDue)},
      drawer:{anchor_date:anchorDate,balance:Math.max(0,money(opening+manualIn+revenue-expenses-manualOut)),opening_balance:money(opening),manual_in:money(manualIn),manual_out:money(manualOut),cash_revenues:money(revenue),cash_expenses:money(expenses),breakdown:{cash_sales:money(cashSales.total),account_payments:money(accountCash.received),refunds:money(cashRefunds.total),expenses:money(expensesTotal.total)}},
      monthly:months.map((label,i)=>({m:i+1,label,total:Math.max(0,money(sales[i]-returns[i]))})),top_products:topProducts,year:new Date().getFullYear()};
  }
  static async getRows({ isAdmin, userId }) {
    const scope = isAdmin ? '' : ' AND inv.cashier_id=?';
    const scopeParams = isAdmin ? [] : [userId];
    const [[todayRaw]] = await db.query(`SELECT COUNT(*) AS invoices_count,COALESCE(SUM(inv.net_total),0) AS total,COALESCE(SUM(inv.items_count),0) AS items FROM invoices inv WHERE DATE(inv.created_at)=CURDATE()${scope}`, scopeParams);
    const [[todayReturnsRaw]] = await db.query('SELECT COALESCE(SUM(total_refund),0) AS total FROM return_invoices WHERE DATE(created_at)=CURDATE()');
    const [[debts]] = await db.query(`SELECT GREATEST(COALESCE((SELECT SUM(GREATEST(net_total-paid_amount,0)) FROM invoices),0)-COALESCE((SELECT SUM(amount) FROM account_payments WHERE party_type='customer'),0),0) AS customers`);
    const [[supplier]] = await db.query(`SELECT
      (SELECT COALESCE(SUM(smi.total),0) FROM stock_movement_items smi JOIN stock_movements sm ON sm.id=smi.movement_id WHERE sm.type='purchase') AS purchases,
      (SELECT COALESCE(SUM(smi.total),0) FROM stock_movement_items smi JOIN stock_movements sm ON sm.id=smi.movement_id WHERE sm.type='return_to_supplier') AS returned,
      (SELECT COALESCE(SUM(paid_amount),0) FROM stock_movements WHERE type='purchase') AS purchase_paid,
      (SELECT COALESCE(SUM(amount),0) FROM account_payments WHERE party_type='supplier') AS account_paid`);
    const [[latestDrawer]] = await db.query('SELECT entry_date,opening_balance,cash_in,cash_out FROM cash_drawer_logs ORDER BY entry_date DESC,id DESC LIMIT 1');
    const fmtDate = value => { const date = value instanceof Date ? value : new Date(value); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; };
    const anchorDate = latestDrawer ? fmtDate(latestDrawer.entry_date) : fmtDate(new Date());
    const [[cashSales]] = await db.query("SELECT COALESCE(SUM(paid_amount),0) AS total FROM invoices WHERE payment_method='cash' AND created_at>=?", [`${anchorDate} 00:00:00`]);
    const [[accountCash]] = await db.query("SELECT COALESCE(SUM(CASE WHEN party_type='customer' THEN amount ELSE 0 END),0) AS received,COALESCE(SUM(CASE WHEN party_type='supplier' THEN amount ELSE 0 END),0) AS paid FROM account_payments WHERE payment_method='cash' AND created_at>=?", [`${anchorDate} 00:00:00`]);
    const [[purchaseCash]] = await db.query("SELECT COALESCE(SUM(paid_amount),0) AS paid FROM stock_movements WHERE type='purchase' AND created_at>=?", [`${anchorDate} 00:00:00`]);
    const [[cashRefunds]] = await db.query("SELECT COALESCE(SUM(r.total_refund),0) AS total FROM return_invoices r JOIN invoices inv ON inv.id=r.original_invoice_id WHERE inv.payment_method='cash' AND r.created_at>=?", [`${anchorDate} 00:00:00`]);
    const [[expensesTotal]] = await db.query('SELECT COALESCE(SUM(amount),0) AS total FROM expenses WHERE expense_date>=?', [anchorDate]);
    const [monthlySales] = await db.query(`SELECT MONTH(inv.created_at) AS m,COALESCE(SUM(inv.net_total),0) AS total FROM invoices inv WHERE YEAR(inv.created_at)=YEAR(CURDATE())${scope} GROUP BY MONTH(inv.created_at)`, scopeParams);
    const [monthlyReturns] = await db.query('SELECT MONTH(created_at) AS m,COALESCE(SUM(total_refund),0) AS total FROM return_invoices WHERE YEAR(created_at)=YEAR(CURDATE()) GROUP BY MONTH(created_at)');
    const topParams = isAdmin ? [] : [userId];
    const [topProducts] = await db.query(`SELECT ii.product_id,COALESCE(p.name,ii.product_name) AS product_name,SUM(ii.quantity) AS qty,SUM(ii.subtotal) AS revenue,COUNT(DISTINCT ii.invoice_id) AS times_sold FROM invoice_items ii JOIN invoices inv ON inv.id=ii.invoice_id LEFT JOIN products p ON p.id=ii.product_id WHERE inv.created_at>=DATE_SUB(CURDATE(),INTERVAL 30 DAY)${scope} GROUP BY ii.product_id,COALESCE(p.name,ii.product_name) ORDER BY qty DESC LIMIT 8`, topParams);
    return { todayRaw,todayReturnsRaw,debts,supplier,latestDrawer,anchorDate,cashSales,accountCash,purchaseCash,cashRefunds,expensesTotal,monthlySales,monthlyReturns,topProducts };
  }

  static async saveDrawer({ opening, cashIn, cashOut, notes, userId }) {
    return db.query(`INSERT INTO cash_drawer_logs (entry_date,opening_balance,cash_in,cash_out,notes,created_by)
      VALUES (CURDATE(),COALESCE(?,0),COALESCE(?,0),COALESCE(?,0),NULLIF(?,''),?)
      ON DUPLICATE KEY UPDATE opening_balance=IF(? IS NOT NULL AND ?<>0,?,opening_balance),
      cash_in=cash_in+COALESCE(?,0),cash_out=cash_out+COALESCE(?,0),notes=COALESCE(NULLIF(?,''),notes)`,
      [opening>0?opening:0,cashIn>0?cashIn:null,cashOut>0?cashOut:null,notes,userId,opening>0?opening:null,opening>0?opening:null,opening>0?opening:null,cashIn>0?cashIn:null,cashOut>0?cashOut:null,notes]);
  }
}

module.exports = Dashboard;
