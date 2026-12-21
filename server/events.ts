import type { Response } from 'express';
import type { MemberRecord, MemberUpdatedEvent } from './types.ts';

interface SseClient {
  id: number;
  res: Response;
}

export class AvailabilityEventHub {
  private clients = new Map<number, SseClient>();
  private nextClientId = 1;
  private heartbeatTimer: ReturnType<typeof setInterval>;

  constructor(heartbeatIntervalMs = 25000) {
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, heartbeatIntervalMs);

    // Do not prevent graceful process exit
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  public addClient(res: Response, initialSnapshot: MemberRecord[]): number {
    const id = this.nextClientId++;
    this.clients.set(id, { id, res });

    this.writeEvent(res, 'sync:init', {
      members: initialSnapshot,
      connectedClients: this.clients.size,
      timestamp: new Date().toISOString(),
    });

    this.broadcast('presence:updated', { connectedClients: this.clients.size });

    return id;
  }

  public removeClient(clientId: number): void {
    if (!this.clients.delete(clientId)) {
      return;
    }
    this.broadcast('presence:updated', { connectedClients: this.clients.size });
  }

  public getClientCount(): number {
    return this.clients.size;
  }

  public broadcastMemberUpdated(
    member: MemberRecord,
    availableCount: number,
    totalCount: number
  ): void {
    const payload: MemberUpdatedEvent = {
      type: 'member:updated',
      member,
      availableCount,
      totalCount,
    };
    this.broadcast('member:updated', payload);
  }

  private broadcast(eventName: string, data: unknown): void {
    const deadClients: number[] = [];
    for (const [id, client] of this.clients.entries()) {
      try {
        this.writeEvent(client.res, eventName, data);
      } catch {
        deadClients.push(id);
      }
    }
    for (const id of deadClients) {
      this.clients.delete(id);
    }
  }

  private writeEvent(res: Response, eventName: string, data: unknown): void {
    if (res.writableEnded || res.destroyed) {
      throw new Error('SSE stream already closed');
    }
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  private sendHeartbeat(): void {
    const deadClients: number[] = [];
    for (const [id, client] of this.clients.entries()) {
      try {
        if (client.res.writableEnded || client.res.destroyed) {
          deadClients.push(id);
          continue;
        }
        client.res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        deadClients.push(id);
      }
    }
    for (const id of deadClients) {
      this.clients.delete(id);
    }
  }

  public close(): void {
    clearInterval(this.heartbeatTimer);
    for (const client of this.clients.values()) {
      if (!client.res.writableEnded) {
        client.res.end();
      }
    }
    this.clients.clear();
  }
}
