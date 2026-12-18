import { doc, getDoc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import {
  CurrencyCode,
  RawMaterial,
  ProductSpec,
  Invoice,
  Expense,
  CartItem
} from '../types';

export const SYNC_META_KEY = 'COSINELAB_SYNC_META_V1';

export type SyncStatus =
  | 'unconfigured'
  | 'signed_out'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'offline'
  | 'error';

export interface AppDataSnapshot {
  currency: CurrencyCode;
  rawMaterials: RawMaterial[];
  products: ProductSpec[];
  invoices: Invoice[];
  expenses: Expense[];
  cart: CartItem[];
}

export interface SyncMeta {
  lastSyncedAt: number | null;
  lastSyncedUid: string | null;
  pendingChanges: boolean;
  deviceId: string;
}

export interface RemoteStateResult {
  exists: boolean;
  data?: AppDataSnapshot;
  updatedAt: number | null;
  deviceId?: string;
}

export interface CloudSyncConflict {
  reason: 'initial_link' | 'both_modified';
  localData: AppDataSnapshot;
  remoteData: AppDataSnapshot;
  remoteUpdatedAt: number | null;
}

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
        lastSyncedUid: typeof parsed.lastSyncedUid === 'string' ? parsed.lastSyncedUid : null,
        pendingChanges: Boolean(parsed.pendingChanges),
        deviceId: typeof parsed.deviceId === 'string' && parsed.deviceId ? parsed.deviceId : generateDeviceId()
      };
    }
  } catch {
    // Ignore parse errors
  }
  const initial: SyncMeta = {
    lastSyncedAt: null,
    lastSyncedUid: null,
    pendingChanges: false,
    deviceId: generateDeviceId()
  };
  saveSyncMeta(initial);
  return initial;
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch (err) {
    console.error('SyncMeta save error:', err);
  }
}

export function markPendingChanges(): SyncMeta {
  const current = getSyncMeta();
  const next: SyncMeta = { ...current, pendingChanges: true };
  saveSyncMeta(next);
  return next;
}

export async function fetchCloudState(uid: string): Promise<RemoteStateResult> {
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }
  const ref = doc(db, 'users', uid, 'appData', 'main');
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return { exists: false, updatedAt: null };
  }
  const raw = snap.data();
  let updatedAt: number | null = null;
  if (raw.updatedAt instanceof Timestamp) {
    updatedAt = raw.updatedAt.toMillis();
  } else if (typeof raw.clientUpdatedAt === 'number') {
    updatedAt = raw.clientUpdatedAt;
  }

  return {
    exists: true,
    updatedAt,
    deviceId: typeof raw.deviceId === 'string' ? raw.deviceId : undefined,
    data: {
      currency: raw.currency === 'SAR' || raw.currency === 'USD' ? raw.currency : 'YER',
      rawMaterials: Array.isArray(raw.rawMaterials) ? raw.rawMaterials : [],
      products: Array.isArray(raw.products) ? raw.products : [],
      invoices: Array.isArray(raw.invoices) ? raw.invoices : [],
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      cart: Array.isArray(raw.cart) ? raw.cart : []
    }
  };
}

export async function pushCloudState(uid: string, snapshot: AppDataSnapshot): Promise<number> {
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }
  const meta = getSyncMeta();
  const now = Date.now();
  const ref = doc(db, 'users', uid, 'appData', 'main');
  await setDoc(ref, {
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
    clientUpdatedAt: now,
    deviceId: meta.deviceId,
    currency: snapshot.currency,
    rawMaterials: snapshot.rawMaterials,
    products: snapshot.products,
    invoices: snapshot.invoices,
    expenses: snapshot.expenses,
    cart: snapshot.cart
  });

  saveSyncMeta({
    ...meta,
    lastSyncedAt: now,
    lastSyncedUid: uid,
    pendingChanges: false
  });
  return now;
}

function mergeById<T extends { id: string | number }>(localList: T[], remoteList: T[]): T[] {
  const seen = new Set(localList.map(item => String(item.id)));
  const merged = [...localList];
  for (const item of remoteList) {
    const key = String(item.id);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export function mergeAppData(local: AppDataSnapshot, remote: AppDataSnapshot): AppDataSnapshot {
  return {
    currency: local.currency || remote.currency || 'YER',
    rawMaterials: mergeById(local.rawMaterials, remote.rawMaterials),
    products: mergeById(local.products, remote.products),
    invoices: mergeById(local.invoices, remote.invoices),
    expenses: mergeById(local.expenses, remote.expenses),
    cart: local.cart.length > 0 ? local.cart : remote.cart
  };
}
