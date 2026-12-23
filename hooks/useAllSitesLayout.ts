'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { ALL_SITES_DEFAULT_LAYOUT, type DashboardLayoutEntry } from '@/components/Dashboard/layoutTypes';

// Layout for the "All sites" home tab. Kept apart from useDashboardLayout
// because that store is keyed by briefing role and this tab is the same for
// every persona. A tiny module-level store read through useSyncExternalStore:
// the server snapshot is the default layout, the client snapshot is whatever
// is in localStorage, so there is no setState-in-effect and no hydration
// mismatch.

const STORAGE_KEY = 'edify:allSitesLayout:v1';

let cached: DashboardLayoutEntry[] | null = null;
const listeners = new Set<() => void>();

/** A tile added since the layout was saved goes in before the next default tile the layout has, so it lands where it was designed to. */
function mergeWithDefaults(stored: DashboardLayoutEntry[]): DashboardLayoutEntry[] {
  const merged = stored.slice();
  ALL_SITES_DEFAULT_LAYOUT.forEach((entry, i) => {
    if (merged.some((e) => e.id === entry.id)) return;
    const nextId = ALL_SITES_DEFAULT_LAYOUT.slice(i + 1).find((d) => merged.some((e) => e.id === d.id))?.id;
    const at = nextId ? merged.findIndex((e) => e.id === nextId) : merged.length;
    merged.splice(at, 0, entry);
  });
  return merged.length === stored.length ? stored : merged;
}

function readStorage(): DashboardLayoutEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ALL_SITES_DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? mergeWithDefaults(parsed as DashboardLayoutEntry[]) : ALL_SITES_DEFAULT_LAYOUT;
  } catch {
    return ALL_SITES_DEFAULT_LAYOUT;
  }
}

function getSnapshot(): DashboardLayoutEntry[] {
  if (cached === null) cached = readStorage();
  return cached;
}

function getServerSnapshot(): DashboardLayoutEntry[] {
  return ALL_SITES_DEFAULT_LAYOUT;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function write(next: DashboardLayoutEntry[]) {
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode: the change just won't persist */
  }
  listeners.forEach((l) => l());
}

export function useAllSitesLayout() {
  const layout = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const setLayout = useCallback((next: DashboardLayoutEntry[]) => write(next), []);
  return { layout, setLayout };
}
