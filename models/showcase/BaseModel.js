/**
 * BaseModel — Mongoose-compatible query builder over better-sqlite3.
 * Provides find / findOne / findById / create / update / delete
 * with chainable sort / skip / limit / select / populate / lean.
 */
const { getDb, generateId, resolveGuildId, guildContext, getModel } = require('./database');

const DATE_FIELDS = new Set([
    'createdAt', 'updatedAt', 'appliedAt', 'approvedAt', 'reviewedAt',
    'startDate', 'endDate', 'startTime', 'endTime', 'lastDutyStart'
]);

/* ─────────────── Query (thenable, chainable) ─────────────── */

class Query {
    constructor(Model, filter, type, explicitGuildId) {
        this._M = Model;
        this._filter = { ...filter };
        this._type = type;
        this._guildId = explicitGuildId || null;
        this._sort = null;
        this._skip = null;
        this._limit = null;
        this._select = null;
        this._pops = [];
    }

    sort(s) { this._sort = s; return this; }
    skip(n) { this._skip = n; return this; }
    limit(n) { this._limit = n; return this; }
    select(s) { this._select = s; return this; }
    lean() { return this; }
    populate(field, sel) { this._pops.push({ field, select: sel }); return this; }

    then(resolve, reject) {
        try { resolve(this._exec()); } catch (e) { if (reject) reject(e); else throw e; }
    }
    catch(fn) { return this.then(undefined, fn); }

    _exec() {
        const M = this._M;
        const filter = this._filter;

        const guildId = this._guildId || resolveGuildId(filter) || guildContext.getStore();
        if (!guildId) throw new Error(`No guildId for ${M.tableName} query`);

        const db = getDb(guildId);

        // SELECT columns (strip m2m fields — they live in join tables, not real columns)
        const m2mFields = new Set(Object.keys(M.m2mConfig));
        let selectCols = '*';
        if (this._select) {
            const parts = (typeof this._select === 'string' ? this._select.split(/\s+/) : this._select)
                .filter(f => f && !m2mFields.has(f));
            const cols = parts.map(f => f === '_id' ? 'id' : `"${f}"`);
            if (!cols.includes('id') && !cols.includes('"id"')) cols.unshift('id');
            selectCols = cols.join(', ');
        }

        const { where, params } = M._buildWhere(filter, db);
        const orderBy = M._buildSort(this._sort);

        let lim = '';
        if (this._type === 'findOne') {
            lim = 'LIMIT 1';
        } else {
            if (this._limit) lim = `LIMIT ${parseInt(this._limit)}`;
            if (this._skip) lim += ` OFFSET ${parseInt(this._skip)}`;
        }

        const sql = `SELECT ${selectCols} FROM "${M.tableName}" ${where} ${orderBy} ${lim}`.replace(/\s+/g, ' ').trim();

        let rows;
        try {
            if (this._type === 'findOne') {
                const row = db.prepare(sql).get(...params);
                rows = row ? [row] : [];
            } else {
                rows = db.prepare(sql).all(...params);
            }
        } catch (e) {
            console.error(`[SQLite] Query error on ${M.tableName}:`, sql, params, e.message);
            throw e;
        }

        let results = rows.map(r => M._deserialize(r, guildId, db));

        for (const pop of this._pops) {
            results = M._handlePopulate(db, results, pop.field, pop.select, guildId);
        }

        return this._type === 'findOne' ? (results[0] || null) : results;
    }
}

/* ─────────── Null-safe query (returned by findById(null)) ─────────── */
const NULL_QUERY = {
    sort() { return this; }, skip() { return this; }, limit() { return this; },
    select() { return this; }, lean() { return this; }, populate() { return this; },
    then(r) { r(null); }, catch() { return this; }
};

/* ─────── AsyncQuery (wraps a Promise, supports .populate() chaining) ─────── */

class AsyncQuery {
    constructor(promise, Model) {
        this._promise = promise;
        this._M = Model;
        this._pops = [];
    }
    populate(field, sel) { this._pops.push({ field, select: sel }); return this; }
    lean() { return this; }
    sort() { return this; }
    select() { return this; }

    then(resolve, reject) {
        const finish = (result) => {
            try {
                if (!result || !this._pops.length) return resolve(result);
                const guildId = result.guildId || guildContext.getStore();
                if (!guildId) return resolve(result);
                const db = getDb(guildId);
                const docs = Array.isArray(result) ? result : [result];
                for (const pop of this._pops) {
                    this._M._handlePopulate(db, docs, pop.field, pop.select, guildId);
                }
                resolve(Array.isArray(result) ? docs : docs[0]);
            } catch (e) {
                if (reject) reject(e); else throw e;
            }
        };
        Promise.resolve(this._promise).then(finish, reject);
    }
    catch(fn) { return Promise.resolve(this).catch(fn); }
}

/* ─────────────── BaseModel ─────────────── */

class BaseModel {
    static tableName = '';
    static jsonFields = [];
    static boolFields = [];
    static m2mConfig = {};   // { field: { joinTable, joinFk, targetFk, targetTable, targetModelName } }
    static refConfig = {};   // { field: { table } }
    static instanceMethods = {};

    /* ── find / findOne / findById ── */

    static find(filter = {}) { return new Query(this, filter, 'find'); }
    static findOne(filter = {}) { return new Query(this, filter, 'findOne'); }

    static findById(id) {
        if (!id) return NULL_QUERY;
        const idStr = typeof id === 'object' ? (id._id || id.id || id.toString()) : String(id);
        return new Query(this, { _id: idStr }, 'findOne');
    }

    /* ── create ── */

    static async create(data) {
        const d = { ...data };
        const guildId = resolveGuildId(d) || guildContext.getStore();
        if (!guildId) throw new Error(`No guildId for ${this.tableName} create`);

        const db = getDb(guildId);
        const id = generateId();
        const now = new Date().toISOString();

        // Extract m2m data
        const m2m = {};
        for (const [field] of Object.entries(this.m2mConfig)) {
            if (d[field] !== undefined) { m2m[field] = Array.isArray(d[field]) ? d[field] : []; delete d[field]; }
        }

        d.id = id;
        if (!d.createdAt) d.createdAt = now;
        if (!d.updatedAt) d.updatedAt = now;

        const row = this._serialize(d);
        const cols = Object.keys(row);
        const sql = `INSERT INTO "${this.tableName}" (${cols.map(c => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`;
        db.prepare(sql).run(...cols.map(c => row[c]));

        // Insert m2m
        for (const [field, config] of Object.entries(this.m2mConfig)) {
            if (m2m[field]) {
                const ids = m2m[field].map(r => r?._id || r?.id || r?.toString?.() || r).filter(Boolean);
                const ins = db.prepare(`INSERT OR IGNORE INTO "${config.joinTable}" ("${config.joinFk}","${config.targetFk}") VALUES (?,?)`);
                for (const tid of ids) ins.run(id, tid);
            }
        }

        const created = db.prepare(`SELECT * FROM "${this.tableName}" WHERE id = ?`).get(id);
        const doc = this._deserialize(created, guildId, db);
        return doc;
    }

    /* ── findOneAndUpdate ── */

    static findOneAndUpdate(filter, update, options = {}) {
        const M = this;
        const promise = M._findOneAndUpdateImpl(filter, update, options);
        return new AsyncQuery(promise, M);
    }

    static async _findOneAndUpdateImpl(filter, update, options = {}) {
        const f = { ...filter };
        const guildId = resolveGuildId(f) || guildContext.getStore();
        if (!guildId) throw new Error(`No guildId for ${this.tableName} findOneAndUpdate`);

        const db = getDb(guildId);
        const { where, params } = this._buildWhere(f, db);
        const existing = db.prepare(`SELECT * FROM "${this.tableName}" ${where} LIMIT 1`).get(...params);

        if (!existing && options.upsert) {
            return this.create({ guildId, ...f, ...update });
        }
        if (!existing) return null;

        const upd = { ...update };
        delete upd.guildId;

        // Sync m2m
        for (const [field, config] of Object.entries(this.m2mConfig)) {
            if (upd[field] !== undefined) {
                const ids = (Array.isArray(upd[field]) ? upd[field] : []).map(r => r?._id || r?.id || r?.toString?.() || r).filter(Boolean);
                db.prepare(`DELETE FROM "${config.joinTable}" WHERE "${config.joinFk}" = ?`).run(existing.id);
                const ins = db.prepare(`INSERT OR IGNORE INTO "${config.joinTable}" ("${config.joinFk}","${config.targetFk}") VALUES (?,?)`);
                for (const tid of ids) ins.run(existing.id, tid);
                delete upd[field];
            }
        }

        // Handle $set shorthand (update may use dot-notation for nested JSON — handle top-level only)
        const row = this._serialize({ ...upd, updatedAt: new Date().toISOString() });
        delete row.id; delete row.createdAt;

        if (Object.keys(row).length > 0) {
            const sets = Object.keys(row).map(k => `"${k}" = ?`).join(', ');
            db.prepare(`UPDATE "${this.tableName}" SET ${sets} WHERE id = ?`).run(...Object.values(row), existing.id);
        }

        if (options.new === false) return this._deserialize(existing, guildId, db);
        const updated = db.prepare(`SELECT * FROM "${this.tableName}" WHERE id = ?`).get(existing.id);
        return this._deserialize(updated, guildId, db);
    }

    static findByIdAndUpdate(id, update, options = {}) {
        if (!id) return NULL_QUERY;
        const guildId = guildContext.getStore();
        const idStr = typeof id === 'object' ? (id._id || id.id || id.toString()) : String(id);
        const M = this;
        const promise = M._findOneAndUpdateImpl(guildId ? { guildId, _id: idStr } : { _id: idStr }, update, options);
        return new AsyncQuery(promise, M);
    }

    /* ── delete ── */

    static async findOneAndDelete(filter) {
        const f = { ...filter };
        const guildId = resolveGuildId(f) || guildContext.getStore();
        if (!guildId) return null;
        const db = getDb(guildId);
        const { where, params } = this._buildWhere(f, db);
        const row = db.prepare(`SELECT * FROM "${this.tableName}" ${where} LIMIT 1`).get(...params);
        if (!row) return null;
        for (const [, cfg] of Object.entries(this.m2mConfig)) {
            db.prepare(`DELETE FROM "${cfg.joinTable}" WHERE "${cfg.joinFk}" = ?`).run(row.id);
        }
        db.prepare(`DELETE FROM "${this.tableName}" WHERE id = ?`).run(row.id);
        return this._deserialize(row, guildId, db);
    }

    static async findByIdAndDelete(id) {
        const guildId = guildContext.getStore();
        const idStr = typeof id === 'object' ? (id._id || id.id || id.toString()) : String(id);
        return this.findOneAndDelete(guildId ? { guildId, _id: idStr } : { _id: idStr });
    }

    /* ── count / updateMany / deleteMany ── */

    static async countDocuments(filter = {}) {
        const f = { ...filter };
        const guildId = resolveGuildId(f) || guildContext.getStore();
        if (!guildId) return 0;
        const db = getDb(guildId);
        const { where, params } = this._buildWhere(f, db);
        return (db.prepare(`SELECT COUNT(*) as c FROM "${this.tableName}" ${where}`).get(...params))?.c || 0;
    }

    static async updateMany(filter, update) {
        const f = { ...filter };
        const guildId = resolveGuildId(f) || guildContext.getStore();
        if (!guildId) return { modifiedCount: 0 };
        const db = getDb(guildId);
        const upd = { ...update }; delete upd.guildId;
        const row = this._serialize({ ...upd, updatedAt: new Date().toISOString() });
        delete row.id; delete row.createdAt;
        const { where, params } = this._buildWhere(f, db);
        if (Object.keys(row).length === 0) return { modifiedCount: 0 };
        const sets = Object.keys(row).map(k => `"${k}" = ?`).join(', ');
        const r = db.prepare(`UPDATE "${this.tableName}" SET ${sets} ${where}`).run(...Object.values(row), ...params);
        return { modifiedCount: r.changes };
    }

    static async deleteMany(filter = {}) {
        const f = { ...filter };
        const guildId = resolveGuildId(f) || guildContext.getStore();
        if (!guildId) return { deletedCount: 0 };
        const db = getDb(guildId);
        const { where, params } = this._buildWhere(f, db);
        const r = db.prepare(`DELETE FROM "${this.tableName}" ${where}`).run(...params);
        return { deletedCount: r.changes };
    }

    /* ═══════════════ SQL building ═══════════════ */

    static _buildWhere(filter, db) {
        const conds = [];
        const params = [];

        for (const [key, val] of Object.entries(filter)) {
            if (key === '$or') {
                const orParts = [];
                for (const item of val) {
                    const sub = [];
                    for (const [k, v] of Object.entries(item)) {
                        const { cond, par } = this._buildCondition(k, v);
                        if (cond) { sub.push(cond); params.push(...par); }
                    }
                    if (sub.length) orParts.push(`(${sub.join(' AND ')})`);
                }
                if (orParts.length) conds.push(`(${orParts.join(' OR ')})`);
                continue;
            }
            const { cond, par } = this._buildCondition(key, val);
            if (cond) { conds.push(cond); params.push(...par); }
        }

        return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
    }

    static _buildCondition(key, val) {
        const col = key === '_id' ? 'id' : key;

        if (val === null || val === undefined) return { cond: `"${col}" IS NULL`, par: [] };

        if (val instanceof RegExp) {
            return { cond: `"${col}" LIKE ? COLLATE NOCASE`, par: [`%${val.source}%`] };
        }
        if (val instanceof Date) {
            return { cond: `"${col}" = ?`, par: [val.toISOString()] };
        }

        if (typeof val === 'object' && !Array.isArray(val)) {
            const hasOps = Object.keys(val).some(k => k.startsWith('$'));
            if (hasOps) return this._buildOpCond(col, val);
            // ObjectId-like
            if (val._id || val.id) return { cond: `"${col}" = ?`, par: [(val._id || val.id).toString()] };
            return { cond: `"${col}" = ?`, par: [JSON.stringify(val)] };
        }

        if (typeof val === 'boolean') return { cond: `"${col}" = ?`, par: [val ? 1 : 0] };

        return { cond: `"${col}" = ?`, par: [val?.toString?.() ?? val] };
    }

    static _buildOpCond(col, val) {
        const parts = [];
        const params = [];

        if ('$in' in val) {
            const arr = val.$in.map(v => (v?._id || v?.id || v)?.toString?.() ?? v);
            if (!arr.length) return { cond: '0=1', par: [] };
            parts.push(`"${col}" IN (${arr.map(() => '?').join(',')})`);
            params.push(...arr);
        }
        if ('$gte' in val) {
            const v = val.$gte instanceof Date ? val.$gte.toISOString() : val.$gte;
            parts.push(`"${col}" >= ?`); params.push(v);
        }
        if ('$lte' in val) {
            const v = val.$lte instanceof Date ? val.$lte.toISOString() : val.$lte;
            parts.push(`"${col}" <= ?`); params.push(v);
        }
        if ('$ne' in val) {
            const v = val.$ne instanceof Date ? val.$ne.toISOString() : (val.$ne?.toString?.() ?? val.$ne);
            parts.push(`"${col}" != ?`); params.push(v);
        }
        if ('$regex' in val) {
            const p = typeof val.$regex === 'string' ? val.$regex : (val.$regex?.source || '');
            parts.push(`"${col}" LIKE ? COLLATE NOCASE`); params.push(`%${p}%`);
        }
        if ('$size' in val) {
            // No-op here; models with array-via-join override _buildCondition
        }

        return { cond: parts.join(' AND ') || '1=1', par: params };
    }

    static _buildSort(sort) {
        if (!sort) return '';
        if (typeof sort === 'string') {
            const parts = sort.split(/\s+/).filter(Boolean).map(p => {
                if (p.startsWith('-')) return `"${p.slice(1)}" DESC`;
                return `"${p}" ASC`;
            });
            return `ORDER BY ${parts.join(', ')}`;
        }
        if (typeof sort === 'object') {
            const parts = Object.entries(sort).map(([k, d]) => `"${k === '_id' ? 'id' : k}" ${d === -1 ? 'DESC' : 'ASC'}`);
            return `ORDER BY ${parts.join(', ')}`;
        }
        return '';
    }

    /* ═══════════════ Serialization ═══════════════ */

    static _deserialize(row, guildId, db) {
        if (!row) return null;
        const doc = { ...row };
        doc._id = doc.id;
        doc.guildId = guildId;

        // JSON
        for (const f of this.jsonFields) {
            if (doc[f] != null && typeof doc[f] === 'string') {
                try { doc[f] = JSON.parse(doc[f]); } catch { /* keep string */ }
            }
        }
        // Booleans
        for (const f of this.boolFields) {
            if (f in doc) doc[f] = !!doc[f];
        }
        // Dates
        for (const key of Object.keys(doc)) {
            if (DATE_FIELDS.has(key) && doc[key] && typeof doc[key] === 'string') {
                const d = new Date(doc[key]);
                if (!isNaN(d.getTime())) doc[key] = d;
            }
        }
        // Load m2m IDs
        for (const [field, cfg] of Object.entries(this.m2mConfig)) {
            const rows = db.prepare(`SELECT "${cfg.targetFk}" FROM "${cfg.joinTable}" WHERE "${cfg.joinFk}" = ?`).all(doc.id);
            doc[field] = rows.map(r => r[cfg.targetFk]);
        }

        // Attach methods
        const Ref = this;
        doc.save = async function () { return Ref._save(this, guildId, db); };
        doc.populate = async function (field, sel) {
            const out = Ref._handlePopulate(db, [this], field, sel, guildId);
            Object.assign(this, out[0]);
            return this;
        };
        for (const [n, fn] of Object.entries(this.instanceMethods || {})) {
            doc[n] = fn.bind(doc);
        }
        return doc;
    }

    static _serialize(data) {
        const row = {};
        for (const [key, val] of Object.entries(data)) {
            if (key === '_id') { row.id = val?.toString?.() ?? val; continue; }
            if (key === 'guildId' || key === '__v' || typeof val === 'function') continue;
            if (this.m2mConfig[key]) continue;

            if (this.jsonFields.includes(key)) {
                row[key] = JSON.stringify(val ?? null);
            } else if (this.boolFields.includes(key)) {
                row[key] = val ? 1 : 0;
            } else if (val instanceof Date) {
                row[key] = val.toISOString();
            } else if (val === undefined) {
                continue;
            } else if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
                row[key] = (val._id || val.id || val.toString?.() || JSON.stringify(val));
            } else {
                row[key] = val;
            }
        }
        return row;
    }

    static _save(doc, guildId, db) {
        if (!db) db = getDb(guildId);
        const data = this._serialize({ ...doc, updatedAt: new Date().toISOString() });
        delete data.id; delete data.createdAt;

        if (Object.keys(data).length > 0) {
            const sets = Object.keys(data).map(k => `"${k}" = ?`).join(', ');
            db.prepare(`UPDATE "${this.tableName}" SET ${sets} WHERE id = ?`).run(...Object.values(data), doc.id || doc._id);
        }

        // Sync m2m
        for (const [field, cfg] of Object.entries(this.m2mConfig)) {
            if (doc[field] !== undefined && Array.isArray(doc[field])) {
                const ids = doc[field].map(r => (r?._id || r?.id || r)?.toString?.() ?? r).filter(Boolean);
                db.prepare(`DELETE FROM "${cfg.joinTable}" WHERE "${cfg.joinFk}" = ?`).run(doc.id || doc._id);
                const ins = db.prepare(`INSERT OR IGNORE INTO "${cfg.joinTable}" ("${cfg.joinFk}","${cfg.targetFk}") VALUES (?,?)`);
                for (const tid of ids) ins.run(doc.id || doc._id, tid);
            }
        }

        // Refresh
        const fresh = db.prepare(`SELECT * FROM "${this.tableName}" WHERE id = ?`).get(doc.id || doc._id);
        if (fresh) {
            const newDoc = this._deserialize(fresh, guildId, db);
            for (const k of Object.keys(newDoc)) {
                if (typeof newDoc[k] !== 'function') doc[k] = newDoc[k];
            }
        }
        return doc;
    }

    /* ═══════════════ Populate ═══════════════ */

    static _handlePopulate(db, docs, field, selectStr, guildId) {
        if (!docs.length) return docs;
        const m2m = this.m2mConfig[field];
        if (m2m) return this._popM2M(db, docs, field, m2m, selectStr, guildId);
        const ref = this.refConfig[field];
        if (ref) return this._popRef(db, docs, field, ref, selectStr, guildId);
        return docs;
    }

    static _popM2M(db, docs, field, cfg, selectStr, guildId) {
        let selectCols = '*';
        if (selectStr) {
            const fields = selectStr.split(/\s+/).filter(Boolean).map(f => f === '_id' ? 'id' : `"${f}"`);
            if (!fields.includes('id') && !fields.includes('"id"')) fields.unshift('id');
            selectCols = fields.join(', ');
        }

        const TModel = getModel(cfg.targetModelName);

        for (const doc of docs) {
            const docId = doc.id || doc._id;
            const joins = db.prepare(`SELECT "${cfg.targetFk}" FROM "${cfg.joinTable}" WHERE "${cfg.joinFk}" = ?`).all(docId);
            const tids = joins.map(r => r[cfg.targetFk]);
            if (!tids.length) { doc[field] = []; continue; }
            const ph = tids.map(() => '?').join(',');
            const rows = db.prepare(`SELECT ${selectCols} FROM "${cfg.targetTable}" WHERE id IN (${ph})`).all(...tids);
            doc[field] = rows.map(r => {
                if (TModel) return TModel._deserialize(r, guildId, db);
                return this._deserializeGeneric(r, cfg.targetTable, guildId);
            });
        }
        return docs;
    }

    static _popRef(db, docs, field, cfg, selectStr, guildId) {
        let selectCols = '*';
        if (selectStr) {
            const fields = selectStr.split(/\s+/).filter(Boolean).map(f => f === '_id' ? 'id' : `"${f}"`);
            if (!fields.includes('id') && !fields.includes('"id"')) fields.unshift('id');
            selectCols = fields.join(', ');
        }

        for (const doc of docs) {
            const refId = doc[field];
            if (!refId || typeof refId === 'object') continue;
            const row = db.prepare(`SELECT ${selectCols} FROM "${cfg.table}" WHERE id = ?`).get(refId);
            if (row) {
                doc[field] = this._deserializeGeneric(row, cfg.table, guildId);
            } else {
                doc[field] = null;
            }
        }
        return docs;
    }

    /** Deserialize a row from a known table without needing a model class */
    static _deserializeGeneric(row, table, guildId) {
        const d = { ...row };
        d._id = d.id;
        d.guildId = guildId;
        // Parse JSON for known tables
        if (table === 'roles') {
            try { if (typeof d.permissions === 'string') d.permissions = JSON.parse(d.permissions); } catch {}
            try { if (typeof d.clothing === 'string') d.clothing = JSON.parse(d.clothing); } catch {}
            if ('isDefault' in d) d.isDefault = !!d.isDefault;
        }
        if (table === 'users') {
            if ('isAdmin' in d) d.isAdmin = !!d.isAdmin;
            if ('isOnDuty' in d) d.isOnDuty = !!d.isOnDuty;
        }
        if (table === 'application_templates') {
            try { if (typeof d.questions === 'string') d.questions = JSON.parse(d.questions); } catch {}
            if ('isOpen' in d) d.isOpen = !!d.isOpen;
        }
        // Dates
        for (const key of Object.keys(d)) {
            if (DATE_FIELDS.has(key) && d[key] && typeof d[key] === 'string') {
                const dt = new Date(d[key]);
                if (!isNaN(dt.getTime())) d[key] = dt;
            }
        }
        return d;
    }
}

module.exports = { BaseModel, Query };
