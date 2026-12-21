import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from './src/shared/protocol.ts';
import {
  createRoomState,
  getRoomSummary,
  handleRoomMessage,
  joinPlayerToRoom,
  reconcileRoomBots,
  tickRoom,
  type RoomState,
  type RoomTransport,
  type ServerPlayer,
} from './src/shared/roomSimulation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TICK_HZ = 20;
const TICK_DT = 1 / TICK_HZ;

interface LocalRoomBundle {
  state: RoomState;
  sockets: Map<string, WebSocket>;
  transport: RoomTransport;
}

const rooms = new Map<string, LocalRoomBundle>();

function getOrCreateLocalRoom(
  roomId: string,
  fillBots = true,
  requestedMode?: Extract<ClientMessage, { type: 'join' }>['mode'],
  requestedMapId?: Extract<ClientMessage, { type: 'join' }>['mapId'],
  botAssignmentMode?: Extract<ClientMessage, { type: 'join' }>['botAssignmentMode'],
  botUnitsBlue?: Extract<ClientMessage, { type: 'join' }>['botUnitsBlue'],
  botUnitsRed?: Extract<ClientMessage, { type: 'join' }>['botUnitsRed'],
  aiDifficulty?: Extract<ClientMessage, { type: 'join' }>['aiDifficulty'],
  weather?: Extract<ClientMessage, { type: 'join' }>['weather'],
  timeOfDay?: Extract<ClientMessage, { type: 'join' }>['timeOfDay'],
): LocalRoomBundle {
  const normalized = roomId.trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
  let bundle = rooms.get(normalized);
  if (!bundle) {
    const sockets = new Map<string, WebSocket>();
    const state = createRoomState(
      normalized,
      fillBots,
      requestedMode,
      requestedMapId,
      botAssignmentMode,
      botUnitsBlue,
      botUnitsRed,
      aiDifficulty,
      weather,
      timeOfDay,
    );
    const transport: RoomTransport = {
      sendToPlayer: (playerId: string, msg: ServerMessage) => {
        const ws = sockets.get(playerId);
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(msg));
        }
      },
      broadcast: (msg: ServerMessage) => {
        const payload = JSON.stringify(msg);
        for (const ws of sockets.values()) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
          }
        }
      },
    };
    bundle = { state, sockets, transport };
    rooms.set(normalized, bundle);
  }
  return bundle;
}

function destroyRoomIfEmpty(bundle: LocalRoomBundle): boolean {
  const humansLeft = Array.from(bundle.state.players.values()).filter((p) => !p.isBot).length;
  if (humansLeft === 0 && bundle.sockets.size === 0) {
    bundle.state.players.clear();
    rooms.delete(bundle.state.roomId);
    return true;
  }
  return false;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, runtime: 'node-express', rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .map((b) => getRoomSummary(b.state))
      .filter((s) => s.humans > 0);
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let currentBundle: LocalRoomBundle | null = null;
    let currentPlayer: ServerPlayer | null = null;

    const detachCurrentPlayer = () => {
      if (!currentBundle || !currentPlayer) return;
      const oldBundle = currentBundle;
      const oldPlayer = currentPlayer;
      currentBundle = null;
      currentPlayer = null;
      oldBundle.state.players.delete(oldPlayer.id);
      oldBundle.sockets.delete(oldPlayer.id);
      if (!destroyRoomIfEmpty(oldBundle)) {
        reconcileRoomBots(oldBundle.state);
      }
    };

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (msg.type === 'join') {
        detachCurrentPlayer();
        const bundle = getOrCreateLocalRoom(
          msg.roomId || 'ALPHA-1',
          msg.fillBots !== false,
          msg.mode,
          msg.mapId,
          msg.botAssignmentMode,
          msg.botUnitsBlue,
          msg.botUnitsRed,
          msg.aiDifficulty,
          msg.weather,
          msg.timeOfDay,
        );

        currentBundle = bundle;
        currentPlayer = joinPlayerToRoom(bundle.state, msg, {
          sendToPlayer: (targetId, out) => {
            if (out.type === 'welcome') {
              bundle.sockets.set(targetId, ws);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(out));
              }
              return;
            }
            bundle.transport.sendToPlayer(targetId, out);
          },
          broadcast: bundle.transport.broadcast,
        });
        bundle.sockets.set(currentPlayer.id, ws);
        return;
      }

      if (!currentBundle || !currentPlayer) return;
      handleRoomMessage(currentBundle.state, currentPlayer, msg, currentBundle.transport);
    });

    ws.on('close', detachCurrentPlayer);
    ws.on('error', detachCurrentPlayer);
  });

  setInterval(() => {
    for (const [, bundle] of rooms) {
      if (destroyRoomIfEmpty(bundle)) {
        continue;
      }
      tickRoom(bundle.state, bundle.transport, TICK_DT);
    }
  }, 1000 / TICK_HZ);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Falcon Strike multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
