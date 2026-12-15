import fs from "fs";
import path from "path";
import type { Model } from "mongoose";
import { isDatabaseConnected } from "./database";

const STORE_FILE = path.join("/tmp", "docuforge-memory-store.json");
const memoryStores = new Map<string, Record<string, any>[]>();
let initializedFromDisk = false;

function reviveValue(val: any): any {
  if (val && typeof val === "object") {
    if (val.__type === "Date") return new Date(val.value);
    if (val.__type === "Map") {
      return new Map(
        (val.entries as [any, any][]).map(([k, v]) => [k, reviveValue(v)])
      );
    }
    if (Array.isArray(val)) return val.map(reviveValue);
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = reviveValue(v);
    }
    return out;
  }
  return val;
}

function serializeValue(val: any): any {
  if (val instanceof Date) return { __type: "Date", value: val.toISOString() };
  if (val instanceof Map) {
    return {
      __type: "Map",
      entries: Array.from(val.entries()).map(([k, v]) => [k, serializeValue(v)]),
    };
  }
  if (Array.isArray(val)) return val.map(serializeValue);
  if (val && typeof val === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (typeof v === "function") continue;
      out[k] = serializeValue(v);
    }
    return out;
  }
  return val;
}

function loadFromDisk() {
  if (initializedFromDisk) return;
  initializedFromDisk = true;
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, "utf-8"));
    if (raw && typeof raw === "object") {
      for (const [col, docs] of Object.entries(raw)) {
        if (Array.isArray(docs)) {
          memoryStores.set(col, docs.map(reviveValue));
        }
      }
    }
  } catch (err) {
    console.warn("[MemoryStore] Failed to load persisted store:", err);
  }
}

function persistToDisk() {
  try {
    const obj: Record<string, any> = {};
    for (const [col, docs] of memoryStores.entries()) {
      obj[col] = docs.map(serializeValue);
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(obj), "utf-8");
  } catch (err) {
    console.warn("[MemoryStore] Failed to persist store:", err);
  }
}

function getStore(name: string): Record<string, any>[] {
  loadFromDisk();
  let store = memoryStores.get(name);
  if (!store) {
    store = [];
    memoryStores.set(name, store);
  }
  return store;
}

function matchesFilter(
  doc: Record<string, any>,
  filter: Record<string, any> = {}
): boolean {
  for (const [key, val] of Object.entries(filter)) {
    if (val === undefined) continue;
    if (val && typeof val === "object" && "$regex" in val) {
      const rx =
        val.$regex instanceof RegExp
          ? val.$regex
          : new RegExp(String(val.$regex), val.$options || "");
      if (!rx.test(String(doc[key] ?? ""))) return false;
      continue;
    }
    if (val instanceof RegExp) {
      if (!val.test(String(doc[key] ?? ""))) return false;
      continue;
    }
    if (doc[key] !== val) return false;
  }
  return true;
}

function makeChainableQuery<T>(
  execFn: () => T,
  isSingle: boolean
): any {
  let sortSpec: Record<string, number> | null = null;
  let skipCount = 0;
  let limitCount: number | null = null;
  let selectFields: string[] | null = null;

  const run = (): any => {
    const raw = execFn();
    if (isSingle) {
      return raw;
    }
    let arr = Array.isArray(raw) ? [...raw] : [];
    if (sortSpec) {
      const entries = Object.entries(sortSpec);
      arr.sort((a, b) => {
        for (const [field, dir] of entries) {
          const av = a[field] instanceof Date ? a[field].getTime() : a[field];
          const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
          if (av < bv) return -1 * dir;
          if (av > bv) return 1 * dir;
        }
        return 0;
      });
    }
    if (skipCount > 0) arr = arr.slice(skipCount);
    if (limitCount !== null) arr = arr.slice(0, limitCount);
    if (selectFields && selectFields.length > 0) {
      arr = arr.map((item) => {
        const picked: Record<string, any> = { _id: item._id };
        for (const f of selectFields!) {
          if (f in item) picked[f] = item[f];
        }
        return picked;
      });
    }
    return arr;
  };

  const queryObj: any = {
    sort(spec: Record<string, number>) {
      sortSpec = spec;
      return queryObj;
    },
    skip(n: number) {
      skipCount = n;
      return queryObj;
    },
    limit(n: number) {
      limitCount = n;
      return queryObj;
    },
    select(fields: string) {
      selectFields = fields.split(/\s+/).filter(Boolean);
      return queryObj;
    },
    lean() {
      return queryObj;
    },
    then(onFulfilled: any, onRejected: any) {
      return Promise.resolve().then(run).then(onFulfilled, onRejected);
    },
    catch(onRejected: any) {
      return Promise.resolve().then(run).catch(onRejected);
    },
  };

  return queryObj;
}

export function withMemoryFallback<T>(
  RealModel: Model<T>,
  collectionName: string,
  applyDefaults?: (data: Record<string, any>) => Record<string, any>
): Model<T> {
  function attachDocMethods(record: Record<string, any>) {
    if (typeof record.markModified !== "function") {
      Object.defineProperty(record, "markModified", {
        value: () => {},
        enumerable: false,
        writable: true,
      });
    }
    if (typeof record.save !== "function") {
      Object.defineProperty(record, "save", {
        value: async () => {
          const store = getStore(collectionName);
          record.updatedAt = new Date();
          if (!record._id) {
            record._id = `${collectionName}_${Date.now()}_${Math.random()
              .toString(36)
              .slice(2, 8)}`;
          }
          if (!record.createdAt) {
            record.createdAt = new Date();
          }
          if (!store.includes(record)) {
            store.push(record);
          }
          persistToDisk();
          return record;
        },
        enumerable: false,
        writable: true,
      });
    }
    return record;
  }

  function buildRecord(data: Record<string, any>): Record<string, any> {
    const now = new Date();
    const base = applyDefaults ? applyDefaults({ ...data }) : { ...data };
    const record: Record<string, any> = {
      _id:
        base._id ||
        `${collectionName}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}`,
      createdAt: base.createdAt || now,
      updatedAt: base.updatedAt || now,
      ...base,
    };
    return attachDocMethods(record);
  }

  const Wrapper: any = function (data: Record<string, any>) {
    if (isDatabaseConnected()) {
      return new (RealModel as any)(data);
    }
    return buildRecord(data);
  };

  Wrapper.findOne = (filter: Record<string, any> = {}) => {
    if (isDatabaseConnected()) {
      return RealModel.findOne(filter as any);
    }
    return makeChainableQuery(() => {
      const store = getStore(collectionName);
      const found = store.find((d) => matchesFilter(d, filter)) || null;
      return found ? attachDocMethods(found) : null;
    }, true);
  };

  Wrapper.find = (filter: Record<string, any> = {}) => {
    if (isDatabaseConnected()) {
      return RealModel.find(filter as any);
    }
    return makeChainableQuery(() => {
      const store = getStore(collectionName);
      return store.filter((d) => matchesFilter(d, filter)).map(attachDocMethods);
    }, false);
  };

  Wrapper.create = async (data: Record<string, any>) => {
    if (isDatabaseConnected()) {
      return RealModel.create(data as any);
    }
    const store = getStore(collectionName);
    const rec = buildRecord(data);
    store.push(rec);
    persistToDisk();
    return rec;
  };

  Wrapper.countDocuments = async (filter: Record<string, any> = {}) => {
    if (isDatabaseConnected()) {
      return RealModel.countDocuments(filter as any);
    }
    const store = getStore(collectionName);
    return store.filter((d) => matchesFilter(d, filter)).length;
  };

  Wrapper.deleteOne = async (filter: Record<string, any> = {}) => {
    if (isDatabaseConnected()) {
      return RealModel.deleteOne(filter as any);
    }
    const store = getStore(collectionName);
    const idx = store.findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) return { deletedCount: 0 };
    store.splice(idx, 1);
    persistToDisk();
    return { deletedCount: 1 };
  };

  Wrapper.deleteMany = async (filter: Record<string, any> = {}) => {
    if (isDatabaseConnected()) {
      return RealModel.deleteMany(filter as any);
    }
    const store = getStore(collectionName);
    let deletedCount = 0;
    for (let i = store.length - 1; i >= 0; i--) {
      if (matchesFilter(store[i], filter)) {
        store.splice(i, 1);
        deletedCount++;
      }
    }
    if (deletedCount > 0) persistToDisk();
    return { deletedCount };
  };

  Wrapper.findOneAndUpdate = async (
    filter: Record<string, any>,
    update: Record<string, any>,
    options: { upsert?: boolean; new?: boolean } = {}
  ) => {
    if (isDatabaseConnected()) {
      return RealModel.findOneAndUpdate(filter as any, update as any, options);
    }
    const store = getStore(collectionName);
    let existing = store.find((d) => matchesFilter(d, filter));
    const setData = update.$set ?? update;
    if (!existing) {
      if (!options.upsert) return null;
      existing = buildRecord({ ...filter, ...setData });
      store.push(existing);
      persistToDisk();
      return existing;
    }
    Object.assign(existing, setData, { updatedAt: new Date() });
    attachDocMethods(existing);
    persistToDisk();
    return existing;
  };

  return Wrapper as Model<T>;
}
