import type { AdminSnapshot } from "./types";

const SNAPSHOT_KEY = "neki-admin:prototype-snapshot:v1";

const getLocalStorage = () => {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

export const loadLocalAdminSnapshot = async (): Promise<Partial<AdminSnapshot> | undefined> => {
  try {
    const raw = getLocalStorage()?.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) as Partial<AdminSnapshot> : undefined;
  } catch {
    return undefined;
  }
};

export const saveLocalAdminSnapshot = async (snapshot: AdminSnapshot) => {
  try {
    getLocalStorage()?.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Device-local persistence is best effort; the in-memory prototype remains usable.
  }
};
