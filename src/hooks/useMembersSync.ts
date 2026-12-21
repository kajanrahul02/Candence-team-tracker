import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConnectionStatus, Member, MemberErrorState } from '../types/member';
import { applyConfirmedMember } from '../utils/availability';

interface UseMembersSyncReturn {
  members: Member[];
  isLoading: boolean;
  isRefreshing: boolean;
  loadError: string | null;
  activeError: MemberErrorState | null;
  cardErrors: Record<number, string>;
  pendingTargets: Record<number, boolean>;
  rollbackShakeIds: Set<number>;
  recentlySyncedIds: Set<number>;
  connectionStatus: ConnectionStatus;
  connectedClients: number;
  lastSyncedAt: string | null;
  refreshMembers: () => Promise<void>;
  toggleAvailability: (memberId: number, nextAvailable: boolean) => Promise<void>;
  dismissActiveError: () => void;
  clearCardError: (memberId: number) => void;
  retryLastFailedToggle: () => Promise<void>;
}

function parseServerErrorMessage(body: unknown, status: number): string {
  if (
    body !== null &&
    typeof body === 'object' &&
    'error' in body &&
    typeof (body as { error: unknown }).error === 'string'
  ) {
    return (body as { error: string }).error;
  }
  if (status >= 500) {
    return `Server error (HTTP ${status}). The change was not saved.`;
  }
  if (status === 404) {
    return 'Team member record could not be found on the server.';
  }
  return `Request failed (HTTP ${status}). Please try again.`;
}

export function useMembersSync(): UseMembersSyncReturn {
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeError, setActiveError] = useState<MemberErrorState | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<number, string>>({});
  const [pendingTargets, setPendingTargets] = useState<Record<number, boolean>>({});
  const [rollbackShakeIds, setRollbackShakeIds] = useState<Set<number>>(new Set());
  const [recentlySyncedIds, setRecentlySyncedIds] = useState<Set<number>>(new Set());
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [connectedClients, setConnectedClients] = useState<number>(1);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const membersRef = useRef<Member[]>([]);
  const pendingIdsRef = useRef<Set<number>>(new Set());
  const selfMutatingIdsRef = useRef<Set<number>>(new Set());
  const shakeTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const syncTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    const shakeTimers = shakeTimersRef.current;
    const syncTimers = syncTimersRef.current;
    return () => {
      for (const timer of shakeTimers.values()) clearTimeout(timer);
      for (const timer of syncTimers.values()) clearTimeout(timer);
      shakeTimers.clear();
      syncTimers.clear();
    };
  }, []);

  const triggerShake = useCallback((memberId: number) => {
    const existing = shakeTimersRef.current.get(memberId);
    if (existing) clearTimeout(existing);

    setRollbackShakeIds((prev) => {
      const next = new Set(prev);
      next.add(memberId);
      return next;
    });

    const timer = setTimeout(() => {
      setRollbackShakeIds((prev) => {
        if (!prev.has(memberId)) return prev;
        const next = new Set(prev);
        next.delete(memberId);
        return next;
      });
      shakeTimersRef.current.delete(memberId);
    }, 420);

    shakeTimersRef.current.set(memberId, timer);
  }, []);

  const triggerRemoteHighlight = useCallback((memberId: number) => {
    const existing = syncTimersRef.current.get(memberId);
    if (existing) clearTimeout(existing);

    setRecentlySyncedIds((prev) => {
      const next = new Set(prev);
      next.add(memberId);
      return next;
    });

    const timer = setTimeout(() => {
      setRecentlySyncedIds((prev) => {
        if (!prev.has(memberId)) return prev;
        const next = new Set(prev);
        next.delete(memberId);
        return next;
      });
      syncTimersRef.current.delete(memberId);
    }, 800);

    syncTimersRef.current.set(memberId, timer);
  }, []);

  const fetchMembers = useCallback(async (isInitial: boolean) => {
    if (isInitial) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setLoadError(null);

    try {
      const res = await fetch('/members', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        let body: unknown = null;
        try {
          body = await res.json();
        } catch {
          body = null;
        }
        throw new Error(parseServerErrorMessage(body, res.status));
      }
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data)) {
        throw new Error('Unexpected response format received from /members.');
      }
      setMembers(data as Member[]);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach the server. Please check your connection and retry.';
      setLoadError(message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initial load from GET /members
  useEffect(() => {
    void fetchMembers(true);
  }, [fetchMembers]);

  // Real-time Server-Sent Events subscription with automatic reconnection
  useEffect(() => {
    if (typeof EventSource === 'undefined') {
      return;
    }

    let isDisposed = false;
    let hasConnectedOnce = false;
    const source = new EventSource('/events');

    source.onopen = () => {
      if (isDisposed) return;
      setConnectionStatus('live');
      if (hasConnectedOnce) {
        // Reconcile full authoritative state after reconnect to prevent missed events
        void fetchMembers(false);
      }
      hasConnectedOnce = true;
    };

    source.onerror = () => {
      if (isDisposed) return;
      setConnectionStatus('reconnecting');
    };

    source.addEventListener('sync:init', (event: MessageEvent<string>) => {
      if (isDisposed) return;
      try {
        const payload = JSON.parse(event.data) as {
          members?: Member[];
          connectedClients?: number;
          timestamp?: string;
        };
        if (Array.isArray(payload.members)) {
          setMembers(payload.members);
          setLoadError(null);
        }
        if (typeof payload.connectedClients === 'number') {
          setConnectedClients(payload.connectedClients);
        }
        setLastSyncedAt(payload.timestamp ?? new Date().toISOString());
        setConnectionStatus('live');
        setIsLoading(false);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    source.addEventListener('member:updated', (event: MessageEvent<string>) => {
      if (isDisposed) return;
      try {
        const payload = JSON.parse(event.data) as { member?: Member };
        if (!payload.member || typeof payload.member.id !== 'number') {
          return;
        }
        const incoming = payload.member;
        setMembers((prev) => applyConfirmedMember(prev, incoming));
        setLastSyncedAt(incoming.updatedAt ?? new Date().toISOString());

        // Highlight card if the update originated from another dashboard/user
        if (!selfMutatingIdsRef.current.has(incoming.id)) {
          triggerRemoteHighlight(incoming.id);
        }
      } catch {
        // Ignore malformed SSE frame
      }
    });

    source.addEventListener('presence:updated', (event: MessageEvent<string>) => {
      if (isDisposed) return;
      try {
        const payload = JSON.parse(event.data) as { connectedClients?: number };
        if (typeof payload.connectedClients === 'number') {
          setConnectedClients(payload.connectedClients);
        }
      } catch {
        // Ignore malformed SSE frame
      }
    });

    return () => {
      isDisposed = true;
      source.close();
    };
  }, [fetchMembers, triggerRemoteHighlight]);

  const toggleAvailability = useCallback(
    async (memberId: number, nextAvailable: boolean) => {
      if (pendingIdsRef.current.has(memberId)) {
        return;
      }
      const currentMember = membersRef.current.find((m) => m.id === memberId);
      if (!currentMember) {
        return;
      }

      pendingIdsRef.current.add(memberId);
      selfMutatingIdsRef.current.add(memberId);
      setPendingTargets((prev) => ({ ...prev, [memberId]: nextAvailable }));

      // Clear any prior inline error for this member when retrying
      setCardErrors((prev) => {
        if (!(memberId in prev)) return prev;
        const next = { ...prev };
        delete next[memberId];
        return next;
      });

      try {
        const res = await fetch(`/members/${encodeURIComponent(String(memberId))}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ available: nextAvailable }),
        });

        let body: unknown = null;
        try {
          body = await res.json();
        } catch {
          body = null;
        }

        if (!res.ok) {
          throw new Error(parseServerErrorMessage(body, res.status));
        }

        const confirmed = body as Member;
        if (
          typeof confirmed?.id !== 'number' ||
          typeof confirmed?.available !== 'boolean'
        ) {
          throw new Error('Server returned an invalid member record.');
        }

        // Only update the card and count AFTER the server confirms
        setMembers((prev) => applyConfirmedMember(prev, confirmed));
        setLastSyncedAt(confirmed.updatedAt ?? new Date().toISOString());

        setActiveError((prev) =>
          prev && prev.memberId === memberId ? null : prev
        );
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Network error while saving availability. Reverted to previous state.';

        // Do NOT change the card color or top count — trigger shake rollback
        triggerShake(memberId);
        setCardErrors((prev) => ({ ...prev, [memberId]: message }));
        setActiveError({
          memberId,
          memberName: currentMember.name,
          attemptedAvailable: nextAvailable,
          message,
        });
      } finally {
        pendingIdsRef.current.delete(memberId);
        setPendingTargets((prev) => {
          const next = { ...prev };
          delete next[memberId];
          return next;
        });
        // Keep selfMutating flag briefly so the matching SSE echo doesn't pulse
        setTimeout(() => {
          selfMutatingIdsRef.current.delete(memberId);
        }, 400);
      }
    },
    [triggerShake]
  );

  const refreshMembers = useCallback(async () => {
    await fetchMembers(false);
  }, [fetchMembers]);

  const dismissActiveError = useCallback(() => {
    setActiveError(null);
  }, []);

  const clearCardError = useCallback((memberId: number) => {
    setCardErrors((prev) => {
      if (!(memberId in prev)) return prev;
      const next = { ...prev };
      delete next[memberId];
      return next;
    });
  }, []);

  const retryLastFailedToggle = useCallback(async () => {
    if (!activeError) return;
    await toggleAvailability(activeError.memberId, activeError.attemptedAvailable);
  }, [activeError, toggleAvailability]);

  return {
    members,
    isLoading,
    isRefreshing,
    loadError,
    activeError,
    cardErrors,
    pendingTargets,
    rollbackShakeIds,
    recentlySyncedIds,
    connectionStatus,
    connectedClients,
    lastSyncedAt,
    refreshMembers,
    toggleAvailability,
    dismissActiveError,
    clearCardError,
    retryLastFailedToggle,
  };
}
