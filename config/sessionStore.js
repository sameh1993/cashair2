const session = require('express-session');
const SessionModel = require('../models/Session');

class MySqlSessionStore extends session.Store {
  constructor() {
    super();
    /* لا نترك الوعد مرفوضًا بدون معالجة حتى لا ينهار السيرفر لو تعذر الاتصال بقاعدة البيانات
       وقت الإقلاع؛ الأخطاء اللاحقة تُعالَج داخل كل دالة. */
    this.ready = this.ensureTable().catch((error) => {
      console.error('⚠️ تعذر تهيئة جدول الجلسات:', error.message);
    });
  }

  async ensureTable() {
    await SessionModel.ensureTable();
  }

  async get(sid, callback) {
    try {
      await this.ready;
      const row = await SessionModel.findById(sid);

      if (!row) return callback(null, null);

      if (Number(row.expires) <= Date.now()) {
        await this.destroy(sid, () => { });
        return callback(null, null);
      }

      const sess = typeof row.sess === 'string' ? JSON.parse(row.sess) : row.sess;
      callback(null, sess);
    } catch (error) {
      callback(error);
    }
  }

  async set(sid, sess, callback) {
    try {
      await this.ready;
      const expires = this.getExpires(sess);
      await SessionModel.save(sid, JSON.stringify(sess), expires);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async destroy(sid, callback) {
    try {
      await this.ready;
      await SessionModel.delete(sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async touch(sid, sess, callback) {
    try {
      await this.ready;
      const expires = this.getExpires(sess);
      await SessionModel.touch(sid, expires);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  getExpires(sess) {
    const expires = sess?.cookie?.expires;
    if (expires) return new Date(expires).getTime();

    const maxAge = Number(sess?.cookie?.originalMaxAge) || 8 * 60 * 60 * 1000;
    return Date.now() + maxAge;
  }
}

module.exports = MySqlSessionStore;
