// The ledger mirrors models/Account.js balance formulas so a statement's
// closing balance matches the balances shown on the accounts screen.
const db = require('../config/db');
const Account = require('./Account');
const Customer = require('./Customer');
const Supplier = require('./Supplier');

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function roundMoney(value) {
  return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
}

function toTime(value) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function startOfDay(dateString) {
  return new Date(`${dateString}T00:00:00`).getTime();
}

function endOfDay(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date.getTime();
}

const sourceRank = {
  invoice: 1,
  purchase: 1,
  payment: 3,
  return: 3
};

function buildStatement({ kind, party, rows, from, to, accountBalance }) {
  const ledger = (rows || [])
    .map((row) => ({
      source: row.source,
      ref_id: Number(row.ref_id) || 0,
      reference: row.reference || '',
      description: row.description || '',
      notes: row.notes || '',
      created_by_name: row.created_by_name || '',
      happened_at: row.happened_at,
      debit: roundMoney(row.debit),
      credit: roundMoney(row.credit),
      payment_method: row.payment_method || ''
    }))
    .filter((row) => row.debit !== 0 || row.credit !== 0)
    .sort((left, right) => (
      toTime(left.happened_at) - toTime(right.happened_at) ||
      (sourceRank[left.source] || 9) - (sourceRank[right.source] || 9) ||
      left.ref_id - right.ref_id
    ));

  const fromTime = from ? startOfDay(from) : null;
  const toTimeLimit = to ? endOfDay(to) : null;

  let openingBalance = 0;
  const periodRows = [];

  for (const row of ledger) {
    const rowTime = toTime(row.happened_at);

    if (fromTime !== null && rowTime < fromTime) {
      openingBalance += row.debit - row.credit;
      continue;
    }

    if (toTimeLimit !== null && rowTime >= toTimeLimit) continue;

    periodRows.push(row);
  }

  let runningBalance = roundMoney(openingBalance);
  const transactions = periodRows.map((row, index) => {
    runningBalance = roundMoney(runningBalance + row.debit - row.credit);
    return { ...row, index: index + 1, balance: runningBalance };
  });

  const totals = transactions.reduce(
    (accumulator, row) => {
      accumulator.debit += row.debit;
      accumulator.credit += row.credit;
      return accumulator;
    },
    { debit: 0, credit: 0 }
  );

  totals.debit = roundMoney(totals.debit);
  totals.credit = roundMoney(totals.credit);
  totals.net = roundMoney(totals.debit - totals.credit);

  const closingBalance = roundMoney(openingBalance + totals.net);
  const safeAccountBalance = roundMoney(accountBalance);

  return {
    kind,
    party,
    from: from || null,
    to: to || null,
    openingBalance: roundMoney(openingBalance),
    closingBalance,
    accountBalance: safeAccountBalance,
    difference: roundMoney(closingBalance - safeAccountBalance),
    totals,
    transactions,
    transactionCount: transactions.length
  };
}

class Statement {
  static async customerStatement(id, { from = null, to = null } = {}) {
    const customer = await Customer.findById(id);
    if (!customer) return null;

    const [rows] = await db.query(`
      SELECT 'invoice' AS source, i.id AS ref_id, i.invoice_number AS reference,
             'فاتورة مبيعات' AS description, i.created_at AS happened_at,
             i.net_total AS debit, LEAST(i.paid_amount, i.net_total) AS credit,
             i.notes AS notes, NULL AS created_by_name, i.payment_method AS payment_method
      FROM invoices i
      WHERE i.customer_id = ?

      UNION ALL

      SELECT 'payment' AS source, ap.id AS ref_id, CONCAT('PAY-', ap.id) AS reference,
             'سداد حساب' AS description, ap.created_at AS happened_at,
             0 AS debit, ap.amount AS credit,
             ap.notes AS notes, u.full_name AS created_by_name, ap.payment_method AS payment_method
      FROM account_payments ap
      LEFT JOIN users u ON u.id = ap.created_by
      WHERE ap.party_type = 'customer' AND ap.party_id = ?

      ORDER BY happened_at ASC, ref_id ASC
    `, [id, id]);

    const accountBalance = await Account.getCustomerBalance(db, id);

    return buildStatement({
      kind: 'customer',
      party: customer,
      rows,
      from,
      to,
      accountBalance
    });
  }

  static async supplierStatement(id, { from = null, to = null } = {}) {
    const supplier = await Supplier.findById(id);
    if (!supplier) return null;

    const [rows] = await db.query(`
      SELECT 'purchase' AS source, sm.id AS ref_id,
             COALESCE(NULLIF(sm.document_number, ''), CONCAT('SM-', sm.id)) AS reference,
             'إذن إضافة مشتريات' AS description, sm.created_at AS happened_at,
             COALESCE((SELECT SUM(smi.total) FROM stock_movement_items smi WHERE smi.movement_id = sm.id), 0) AS debit,
             sm.paid_amount AS credit,
             sm.notes AS notes, u.full_name AS created_by_name, NULL AS payment_method
      FROM stock_movements sm
      LEFT JOIN users u ON u.id = sm.created_by
      WHERE sm.supplier_name = ? AND sm.type = 'purchase'

      UNION ALL

      SELECT 'return' AS source, sm.id AS ref_id,
             COALESCE(NULLIF(sm.document_number, ''), CONCAT('SM-', sm.id)) AS reference,
             'مرتجع مورد' AS description, sm.created_at AS happened_at,
             0 AS debit,
             COALESCE((SELECT SUM(smi.total) FROM stock_movement_items smi WHERE smi.movement_id = sm.id), 0) AS credit,
             sm.notes AS notes, u.full_name AS created_by_name, NULL AS payment_method
      FROM stock_movements sm
      LEFT JOIN users u ON u.id = sm.created_by
      WHERE sm.supplier_name = ? AND sm.type = 'return_to_supplier'

      UNION ALL

      SELECT 'payment' AS source, ap.id AS ref_id, CONCAT('PAY-', ap.id) AS reference,
             'سداد مورد' AS description, ap.created_at AS happened_at,
             0 AS debit, ap.amount AS credit,
             ap.notes AS notes, u.full_name AS created_by_name, ap.payment_method AS payment_method
      FROM account_payments ap
      LEFT JOIN users u ON u.id = ap.created_by
      WHERE ap.party_type = 'supplier' AND ap.party_id = ?

      ORDER BY happened_at ASC, ref_id ASC
    `, [supplier.name, supplier.name, id]);

    const accountBalance = await Account.getSupplierBalance(db, id);

    return buildStatement({
      kind: 'supplier',
      party: supplier,
      rows,
      from,
      to,
      accountBalance
    });
  }
}

module.exports = Statement;
