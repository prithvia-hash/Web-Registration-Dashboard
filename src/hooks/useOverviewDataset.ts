import React from 'react';
import { User } from 'firebase/auth';
import {
  clearCachedToken,
  googleSignIn,
  initAuth,
  logout,
} from '../services/googleAuth';
import {
  fetchOverviewDataset,
  hydrateDatasetDates,
  SheetsApiError,
} from '../services/googleSheetsOverview';
import {
  OVERVIEW_SPREADSHEET_ID,
  OverviewDataset,
  TabMapping,
} from '../types/overview';

const AUTO_REFRESH_MS = 60_000;
export const SNAPSHOT_STORAGE_KEY = 'omsree_overview_snapshot_v14';

export type SyncMode =
  | 'checking'
  | 'public-live'
  | 'oauth-live'
  | 'cached'
  | 'needs-access';

function loadCachedSnapshot(): OverviewDataset | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OverviewDataset;
    if (!parsed || !parsed.spreadsheetTitle) return null;
    return hydrateDatasetDates(parsed);
  } catch {
    return null;
  }
}

function saveCachedSnapshot(dataset: OverviewDataset) {
  try {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota limits
  }
}

export interface OverviewDatasetState {
  dataset: OverviewDataset | null;
  syncMode: SyncMode;
  isLoading: boolean;
  isRefreshing: boolean;
  fetchError: string | null;
  requiresPublicSharing: boolean;
  autoRefreshEnabled: boolean;
  setAutoRefreshEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  selectedFY: string;
  setSelectedFY: React.Dispatch<React.SetStateAction<string>>;
  token: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  handleManualRefresh: () => Promise<void>;
  handleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
}

export function useOverviewDataset(): OverviewDatasetState {
  const [, setUser] = React.useState<User | null>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = React.useState(false);
  const [authNotice, setAuthNotice] = React.useState<string | null>(null);

  const [dataset, setDataset] = React.useState<OverviewDataset | null>(() =>
    loadCachedSnapshot()
  );
  const [syncMode, setSyncMode] = React.useState<SyncMode>(() =>
    loadCachedSnapshot() ? 'cached' : 'checking'
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [requiresPublicSharing, setRequiresPublicSharing] = React.useState(false);
  const [customMapping] = React.useState<TabMapping | undefined>(undefined);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = React.useState(true);
  const [selectedFY, setSelectedFY] = React.useState<string>(
    'April 2026–March 2027 FY'
  );

  const applyDataset = React.useCallback(
    (next: OverviewDataset, mode: 'public-live' | 'oauth-live') => {
      setDataset(next);
      setSyncMode(mode);
      setRequiresPublicSharing(false);
      saveCachedSnapshot(next);
    },
    []
  );

  const fetchPublicSheet = React.useCallback(
    async (opts?: {
      silent?: boolean;
      force?: boolean;
      mappingOverride?: TabMapping;
    }) => {
      if (opts?.silent) {
        setIsRefreshing(true);
      } else if (!dataset) {
        setIsLoading(true);
      }
      try {
        const params = new URLSearchParams();
        if (opts?.force) params.set('force', '1');
        const mappingToUse = opts?.mappingOverride ?? customMapping;
        if (mappingToUse) params.set('mapping', JSON.stringify(mappingToUse));
        const res = await fetch(`/api/overview-sheet?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as
          | { ok: true; dataset: OverviewDataset }
          | { ok: false; requiresPublicSharing?: boolean; reason?: string };
        if (json.ok && json.dataset) {
          applyDataset(hydrateDatasetDates(json.dataset), 'public-live');
          setFetchError(null);
          return true;
        }
        if (!json.ok && json.requiresPublicSharing) {
          setRequiresPublicSharing(true);
        }
        return false;
      } catch {
        return false;
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [applyDataset, customMapping, dataset]
  );

  const loadViaOAuth = React.useCallback(
    async (
      accessToken: string,
      opts?: { silent?: boolean; mappingOverride?: TabMapping }
    ) => {
      if (opts?.silent) {
        setIsRefreshing(true);
      } else if (!dataset) {
        setIsLoading(true);
      }
      setFetchError(null);
      try {
        const result = await fetchOverviewDataset(
          accessToken,
          OVERVIEW_SPREADSHEET_ID,
          opts?.mappingOverride ?? customMapping
        );
        applyDataset(result, 'oauth-live');
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          clearCachedToken();
          setToken(null);
          setAuthNotice(
            'Google session expired. Click Sync with Google to refresh.'
          );
          setSyncMode(dataset ? 'cached' : 'needs-access');
          return;
        }
        if (err instanceof SheetsApiError && err.status === 403) {
          setFetchError(
            'Access denied by Google Sheets. Ensure this Google account has view access to the spreadsheet.'
          );
        } else {
          setFetchError(
            err instanceof Error
              ? err.message
              : 'Unable to load data from Google Sheets.'
          );
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [applyDataset, customMapping, dataset]
  );

  React.useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const bootedRef = React.useRef(false);
  React.useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    (async () => {
      const ok = await fetchPublicSheet();
      if (!ok) {
        setSyncMode((prev) =>
          prev === 'public-live' ? prev : dataset ? 'cached' : 'needs-access'
        );
      }
    })();
  }, [fetchPublicSheet, dataset]);

  React.useEffect(() => {
    if (!token) return;
    if (syncMode !== 'public-live') {
      loadViaOAuth(token, { silent: Boolean(dataset) });
    }
  }, [token]);

  React.useEffect(() => {
    if (!autoRefreshEnabled) return;
    const id = window.setInterval(() => {
      if (token && syncMode === 'oauth-live') {
        loadViaOAuth(token, { silent: true });
      } else {
        fetchPublicSheet({ silent: true, force: true });
      }
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [autoRefreshEnabled, token, syncMode, loadViaOAuth, fetchPublicSheet]);

  const handleManualRefresh = React.useCallback(async () => {
    if (token && syncMode === 'oauth-live') {
      await loadViaOAuth(token, { silent: true });
      return;
    }
    const ok = await fetchPublicSheet({ silent: true, force: true });
    if (!ok && token) {
      await loadViaOAuth(token, { silent: true });
    }
  }, [token, syncMode, loadViaOAuth, fetchPublicSheet]);

  const handleSignIn = React.useCallback(async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      await loadViaOAuth(result.accessToken, { silent: Boolean(dataset) });
    } catch {
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }, [loadViaOAuth, dataset]);

  const handleSignOut = React.useCallback(async () => {
    await logout();
    setUser(null);
    setToken(null);
    if (syncMode === 'oauth-live') {
      setSyncMode(dataset ? 'cached' : 'needs-access');
    }
  }, [syncMode, dataset]);

  return {
    dataset,
    syncMode,
    isLoading,
    isRefreshing,
    fetchError,
    requiresPublicSharing,
    autoRefreshEnabled,
    setAutoRefreshEnabled,
    selectedFY,
    setSelectedFY,
    token,
    isSigningIn,
    authNotice,
    handleManualRefresh,
    handleSignIn,
    handleSignOut,
  };
}
