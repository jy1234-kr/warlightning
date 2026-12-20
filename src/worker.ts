import type { ClientMessage, RoomSummary, ServerMessage } from './shared/protocol';
import {
  createRoomState,
  getRoomSummary,
  handleRoomMessage,
  joinPlayerToRoom,
  reconcileRoomBots,
  restoreRoomFromMeta,
  serializePersistedRoomMeta,
  tickRoom,
  type PersistedRoomMeta,
  type RoomState,
  type RoomTransport,
  type ServerPlayer,
} from './shared/roomSimulation';

// Lightweight Cloudflare Workers & Durable Objects type declarations so `tsc --noEmit`
// validates cleanly alongside Vite/Node without requiring @cloudflare/workers-types.
interface CfWebSocket extends WebSocket {
  accept?: () => void;
  serializeAttachment?: (attachment: unknown) => void;
  deserializeAttachment?: () => unknown;
}

interface CfResponseInit extends ResponseInit {
  webSocket?: CfWebSocket;
}

interface CfWebSocketPair {
  0: CfWebSocket;
  1: CfWebSocket;
}

declare const WebSocketPair: {
  new (): CfWebSocketPair;
};

interface DurableObjectStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  setAlarm(scheduledTime: number | Date): Promise<void>;
  deleteAlarm(): Promise<void>;
}

interface DurableObjectState {
  id: { toString(): string; name?: string };
  storage: DurableObjectStorage;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): CfWebSocket[];
}

interface DurableObjectStub {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  COMBAT_ROOM: DurableObjectNamespace;
  ROOM_REGISTRY: DurableObjectNamespace;
  ASSETS?: AssetsFetcher;
}

interface SocketAttachment {
  playerId?: string;
  roomId?: string;
}

const TICK_MS = 50; // 20 Hz simulation tick
const TICK_DT = TICK_MS / 1000;

export class RoomRegistryDO {
  private ctx: DurableObjectState;
  private summaries = new Map<string, RoomSummary & { updatedAt: number }>();

  constructor(ctx: DurableObjectState) {
    this.ctx = ctx;
    void this.ctx.blockConcurrencyWhile(async () => {
      const saved = await this.ctx.storage.get<Record<string, RoomSummary & { updatedAt: number }>>('rooms');
      if (saved) {
        for (const [k, v] of Object.entries(saved)) {
          this.summaries.set(k, v);
        }
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === 'POST' && url.pathname === '/update') {
      const summary = (await request.json()) as RoomSummary;
      if (summary.humans <= 0) {
        this.summaries.delete(summary.roomId);
      } else {
        this.summaries.set(summary.roomId, { ...summary, updatedAt: now });
      }
      await this.ctx.storage.put('rooms', Object.fromEntries(this.summaries.entries()));
      return Response.json({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/remove') {
      const body = (await request.json()) as { roomId: string };
      this.summaries.delete(body.roomId);
      await this.ctx.storage.put('rooms', Object.fromEntries(this.summaries.entries()));
      return Response.json({ ok: true });
    }

    // Prune stale summaries older than 2 minutes
    let changed = false;
    for (const [id, item] of this.summaries) {
      if (now - item.updatedAt > 120_000 || item.humans <= 0) {
        this.summaries.delete(id);
        changed = true;
      }
    }
    if (changed) {
      await this.ctx.storage.put('rooms', Object.fromEntries(this.summaries.entries()));
    }

    const list: RoomSummary[] = Array.from(this.summaries.values()).map(
      ({ updatedAt: _u, ...rest }) => rest,
    );
    return Response.json({ rooms: list });
  }
}

export class CombatRoomDO {
  private ctx: DurableObjectState;
  private env: Env;
  private room: RoomState | null = null;
  private tickCount = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    void this.ctx.blockConcurrencyWhile(async () => {
      const meta = await this.ctx.storage.get<PersistedRoomMeta>('roomMeta');
      if (meta) {
        this.room = restoreRoomFromMeta(meta);
      }
    });
  }

  private getTransport(): RoomTransport {
    return {
      sendToPlayer: (playerId: string, msg: ServerMessage) => {
        const payload = JSON.stringify(msg);
        for (const ws of this.ctx.getWebSockets()) {
          const att = ws.deserializeAttachment?.() as SocketAttachment | undefined;
          if (att?.playerId === playerId) {
            try {
              ws.send(payload);
            } catch {
              // Ignore closed/hibernated socket send failure
            }
          }
        }
      },
      broadcast: (msg: ServerMessage) => {
        const payload = JSON.stringify(msg);
        for (const ws of this.ctx.getWebSockets()) {
          try {
            ws.send(payload);
          } catch {
            // Ignore closed socket
          }
        }
      },
    };
  }

  private async syncRegistry(): Promise<void> {
    if (!this.room || !this.env.ROOM_REGISTRY) return;
    try {
      const regId = this.env.ROOM_REGISTRY.idFromName('global');
      const stub = this.env.ROOM_REGISTRY.get(regId);
      await stub.fetch('https://registry.internal/update', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(getRoomSummary(this.room)),
      });
    } catch {
      // Registry sync is best-effort
    }
  }

  private async persistRoomMeta(): Promise<void> {
    if (!this.room) return;
    await this.ctx.storage.put('roomMeta', serializePersistedRoomMeta(this.room));
  }

  private async removeFromRegistry(roomId: string): Promise<void> {
    if (!this.env.ROOM_REGISTRY) return;
    try {
      const regId = this.env.ROOM_REGISTRY.idFromName('global');
      const stub = this.env.ROOM_REGISTRY.get(regId);
      await stub.fetch('https://registry.internal/remove', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ roomId }),
      });
    } catch {
      // Best-effort registry cleanup
    }
  }

  private async destroyRoom(roomIdHint?: string): Promise<void> {
    const targetRoomId = this.room?.roomId || roomIdHint;
    if (this.room) {
      this.room.players.clear();
      this.room = null;
    }
    this.tickCount = 0;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.delete('roomMeta');
    if (targetRoomId) {
      await this.removeFromRegistry(targetRoomId);
    }
  }

  private async ensureAlarmRunning(): Promise<void> {
    const hasHumans = this.ctx.getWebSockets().length > 0;
    if (hasHumans) {
      await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/internal/summary') {
      if (!this.room) {
        return Response.json({ room: null });
      }
      return Response.json({ room: getRoomSummary(this.room) });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket Upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const roomHint = (url.searchParams.get('room') || 'ALPHA-1').toUpperCase().slice(0, 16);
    if (!this.room) {
      this.room = createRoomState(roomHint);
    }

    server.serializeAttachment?.({ roomId: roomHint } satisfies SocketAttachment);
    this.ctx.acceptWebSocket(server);
    await this.ensureAlarmRunning();

    return new Response(null, {
      status: 101,
      webSocket: client,
    } as CfResponseInit);
  }

  async webSocketMessage(ws: CfWebSocket, message: string | ArrayBuffer): Promise<void> {
    let msg: ClientMessage;
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      msg = JSON.parse(text);
    } catch {
      return;
    }

    const attachment = (ws.deserializeAttachment?.() as SocketAttachment | undefined) || {};
    const transport = this.getTransport();

    if (msg.type === 'join') {
      if (!this.room || (this.room.players.size === 0 && (msg.mode || msg.mapId))) {
        this.room = createRoomState(
          msg.roomId || attachment.roomId || 'ALPHA-1',
          msg.fillBots !== false,
          msg.mode,
          msg.mapId,
          msg.botAssignmentMode,
          msg.botUnitsBlue,
          msg.botUnitsRed,
        );
      }

      if (attachment.playerId) {
        this.room.players.delete(attachment.playerId);
        reconcileRoomBots(this.room);
      }

      // Close/detach any stale reference and bind playerId tag
      const player: ServerPlayer = joinPlayerToRoom(this.room, msg, {
        sendToPlayer: (targetId, out) => {
          if (out.type === 'welcome') {
            try {
              ws.send(JSON.stringify(out));
            } catch {
              // Ignore
            }
            return;
          }
          transport.sendToPlayer(targetId, out);
        },
        broadcast: transport.broadcast,
      });

      ws.serializeAttachment?.({
        playerId: player.id,
        roomId: this.room.roomId,
      } satisfies SocketAttachment);

      await this.persistRoomMeta();
      await this.syncRegistry();
      await this.ensureAlarmRunning();
      return;
    }

    if (!this.room || !attachment.playerId) return;
    let player = this.room.players.get(attachment.playerId);
    if (!player) return;

    // Route direct player messages using attachment-resolved player lookup
    const perSocketTransport: RoomTransport = {
      sendToPlayer: (targetId, out) => {
        for (const sock of this.ctx.getWebSockets()) {
          const att = sock.deserializeAttachment?.() as SocketAttachment | undefined;
          if (att?.playerId === targetId) {
            try {
              sock.send(JSON.stringify(out));
            } catch {
              // Ignore
            }
          }
        }
      },
      broadcast: transport.broadcast,
    };

    handleRoomMessage(this.room, player, msg, perSocketTransport);
    if (msg.type === 'update_bot_config' || msg.type === 'restart_match') {
      await this.persistRoomMeta();
      await this.syncRegistry();
    }
  }

  async webSocketClose(ws: CfWebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: CfWebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  private async handleDisconnect(ws: CfWebSocket): Promise<void> {
    const attachment = (ws.deserializeAttachment?.() as SocketAttachment | undefined) || {};
    const roomIdHint = this.room?.roomId || attachment.roomId;
    if (this.room && attachment.playerId) {
      this.room.players.delete(attachment.playerId);
    }
    const humansLeft = this.room
      ? Array.from(this.room.players.values()).filter((p) => !p.isBot).length
      : 0;
    const activeSockets = this.ctx.getWebSockets().filter((sock) => sock !== ws);
    if (humansLeft === 0 && activeSockets.length === 0) {
      await this.destroyRoom(roomIdHint);
      return;
    }
    if (!this.room) return;
    reconcileRoomBots(this.room);
    await this.persistRoomMeta();
    await this.syncRegistry();
  }

  async alarm(): Promise<void> {
    if (!this.room) return;
    const sockets = this.ctx.getWebSockets();
    const activePlayerIds = new Set<string>();
    for (const sock of sockets) {
      const att = sock.deserializeAttachment?.() as SocketAttachment | undefined;
      if (att?.playerId) activePlayerIds.add(att.playerId);
    }

    const humansLeft = Array.from(this.room.players.values()).filter((p) => !p.isBot).length;
    if (sockets.length === 0 || (humansLeft === 0 && activePlayerIds.size === 0)) {
      await this.destroyRoom(this.room.roomId);
      return;
    }
    if (activePlayerIds.size === 0) {
      await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
      return;
    }

    const transport: RoomTransport = {
      sendToPlayer: (targetId, out) => {
        const payload = JSON.stringify(out);
        for (const sock of sockets) {
          const att = sock.deserializeAttachment?.() as SocketAttachment | undefined;
          if (att?.playerId === targetId) {
            try {
              sock.send(payload);
            } catch {
              // Ignore
            }
          }
        }
      },
      broadcast: (out) => {
        const payload = JSON.stringify(out);
        for (const sock of sockets) {
          try {
            sock.send(payload);
          } catch {
            // Ignore
          }
        }
      },
    };

    tickRoom(this.room, transport, TICK_DT);
    this.tickCount++;
    if (this.tickCount % 40 === 0) {
      await this.persistRoomMeta();
      await this.syncRegistry();
    }

    await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, runtime: 'cloudflare-workers-do' });
    }

    if (url.pathname === '/api/rooms') {
      const regId = env.ROOM_REGISTRY.idFromName('global');
      const stub = env.ROOM_REGISTRY.get(regId);
      return stub.fetch('https://registry.internal/list');
    }

    if (url.pathname === '/ws') {
      const roomName = (url.searchParams.get('room') || 'ALPHA-1')
        .trim()
        .toUpperCase()
        .slice(0, 16) || 'ALPHA-1';
      const doId = env.COMBAT_ROOM.idFromName(roomName);
      const stub = env.COMBAT_ROOM.get(doId);
      return stub.fetch(request);
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return assetRes;
      }
      // SPA fallback to index.html
      const indexReq = new Request(new URL('/index.html', request.url), request);
      return env.ASSETS.fetch(indexReq);
    }

    return new Response('Falcon Strike Cloudflare Worker Ready', { status: 200 });
  },
};
