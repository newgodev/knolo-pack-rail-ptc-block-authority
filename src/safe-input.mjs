// Defensive fail-closed input inspection helpers.
// Guards all untrusted object/array/prototype operations inside try/catch,
// rejects -0, NaN, Infinity, revoked Proxies, throwing getters, throwing .length
// Proxies, sparse arrays, exotic built-ins (incl. WeakRef, FinalizationRegistry,
// Symbol.toStringTag spoofing), and prototype-pollution keys with zero mutation.
// Apache-2.0.
import { types as nodeTypes } from 'node:util';

export const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const MAX_SAFE_ARRAY_ITEMS = 10_000;

export function safeIsArray(value) {
  try { return Array.isArray(value); } catch { return false; }
}

export function safeGetProto(value) {
  try { return { ok: true, proto: Object.getPrototypeOf(value) }; } catch { return { ok: false, proto: null }; }
}

export function safeOwnKeys(value) {
  try { return { ok: true, keys: Reflect.ownKeys(value) }; } catch { return { ok: false, keys: [] }; }
}

export function safeGet(obj, key) {
  try {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      return { ok: false, missing: true, value: undefined };
    }
    return { ok: true, missing: false, value: obj[key] };
  } catch {
    return { ok: false, missing: false, value: undefined };
  }
}

export function safeArrayLength(arr, maxLen = MAX_SAFE_ARRAY_ITEMS) {
  if (!safeIsArray(arr)) return { ok: false, length: 0, reason: 'not-an-array' };
  let len;
  try { len = arr.length; } catch { return { ok: false, length: 0, reason: 'array-length-threw' }; }
  const num = safeFiniteNumber(len);
  if (!num.ok || !Number.isInteger(num.value) || num.value < 0 || num.value > maxLen) {
    return { ok: false, length: 0, reason: 'invalid-or-unbounded-array-length' };
  }
  return { ok: true, length: num.value };
}

export function safeArrayItem(arr, index) {
  try {
    if (!Object.prototype.hasOwnProperty.call(arr, index)) return { ok: false, value: undefined };
    return { ok: true, value: arr[index] };
  } catch {
    return { ok: false, value: undefined };
  }
}

function isWeakRefOrFinalizerSafe(value) {
  try {
    WeakRef.prototype.deref.call(value);
    return true;
  } catch {
    // not a WeakRef
  }
  try {
    FinalizationRegistry.prototype.unregister.call(value, {});
    return true;
  } catch {
    // not a FinalizationRegistry
  }
  return false;
}

function isExoticBuiltinSafe(value) {
  try {
    if (
      nodeTypes.isNativeError(value) ||
      nodeTypes.isDate(value) ||
      nodeTypes.isRegExp(value) ||
      nodeTypes.isMap(value) ||
      nodeTypes.isSet(value) ||
      nodeTypes.isPromise(value) ||
      nodeTypes.isArrayBufferView(value) ||
      nodeTypes.isAnyArrayBuffer(value) ||
      nodeTypes.isBoxedPrimitive(value) ||
      nodeTypes.isWeakMap(value) ||
      nodeTypes.isWeakSet(value)
    ) {
      return true;
    }
    if (Object.prototype.hasOwnProperty.call(value, Symbol.toStringTag)) return true;
    return isWeakRefOrFinalizerSafe(value);
  } catch {
    return true;
  }
}

export function isPlainObjectSafe(value) {
  if (value === null || typeof value !== 'object') return false;
  if (safeIsArray(value)) return false;
  if (isExoticBuiltinSafe(value)) return false;
  const protoRes = safeGetProto(value);
  if (!protoRes.ok) return false;
  if (protoRes.proto !== Object.prototype && protoRes.proto !== null) return false;
  const own = safeOwnKeys(value);
  if (!own.ok) return false;
  for (const k of own.keys) {
    if (typeof k === 'string' && FORBIDDEN_KEYS.has(k)) return false;
  }
  return true;
}

export function safeFiniteNumber(value) {
  try {
    if (typeof value !== 'number') return { ok: false, reason: 'not-a-number' };
    if (Object.is(value, -0)) return { ok: false, reason: 'negative-zero-rejected' };
    if (!Number.isFinite(value)) return { ok: false, reason: 'non-finite-number' };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'number-read-error' };
  }
}

export function safeNonNegInt(value) {
  const num = safeFiniteNumber(value);
  if (!num.ok) return num;
  if (!Number.isInteger(num.value) || num.value < 0) return { ok: false, reason: 'not-non-negative-integer' };
  return num;
}

export function safeNonEmptyString(value) {
  try {
    if (typeof value !== 'string') return { ok: false, reason: 'not-a-string' };
    const trimmed = value.trim();
    if (trimmed.length === 0) return { ok: false, reason: 'empty-string' };
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, reason: 'string-read-error' };
  }
}

export function safeString(value) {
  try {
    if (typeof value !== 'string') return { ok: false, reason: 'not-a-string' };
    return { ok: true, value: value.trim() };
  } catch {
    return { ok: false, reason: 'string-read-error' };
  }
}

export function safeBoolean(value) {
  try {
    if (typeof value !== 'boolean') return { ok: false, reason: 'not-a-boolean' };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'boolean-read-error' };
  }
}

const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function parseStrictUtcMs(value) {
  const s = safeNonEmptyString(value);
  if (!s.ok) return { ok: false, reason: s.reason, ms: null };
  if (!ISO_UTC_RE.test(s.value)) return { ok: false, reason: 'invalid-utc-format', ms: null };
  const ms = Date.parse(s.value);
  if (!Number.isFinite(ms)) return { ok: false, reason: 'invalid-utc-date', ms: null };
  return { ok: true, value: s.value, ms };
}
