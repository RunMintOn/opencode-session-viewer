import chokidar from 'chokidar';
import fs from 'fs';
import { homedir } from 'os';
import path from 'path';
import { WebSocketServer } from 'ws';

const storageRoot = path.join(homedir(), '.local', 'share', 'opencode', 'storage');
const eventTypes = {
  add: 'file:add',
  change: 'file:change',
  unlink: 'file:unlink',
};

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server });

  let watcher;
  try {
    if (fs.existsSync(storageRoot)) {
      watcher = chokidar.watch(storageRoot, {
        ignoreInitial: true,
        persistent: true,
      });
    } else {
      console.warn(`[ws] watch path unavailable: ${storageRoot}`);
    }
  } catch (error) {
    console.error('[ws] failed to initialize watcher', error);
  }

  const broadcast = (payload) => {
    const message = JSON.stringify(payload);

    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(message);
      }
    }
  };

  const emitFileEvent = (type, filePath) => {
    const payload = {
      type,
      path: filePath,
    };

    console.log(`[ws] ${type} ${filePath}`);
    broadcast(payload);
  };

  wss.on('connection', (ws, request) => {
    console.log(`[ws] client connected from ${request.socket.remoteAddress}`);

    ws.on('close', () => {
      console.log('[ws] client disconnected');
    });
  });

  if (watcher) {
    watcher.on('add', (filePath) => emitFileEvent(eventTypes.add, filePath));
    watcher.on('change', (filePath) => emitFileEvent(eventTypes.change, filePath));
    watcher.on('unlink', (filePath) => emitFileEvent(eventTypes.unlink, filePath));

    watcher.on('ready', () => {
      console.log(`[ws] watching path: ${storageRoot}`);
    });

    watcher.on('error', (error) => {
      console.error('[ws] watcher error', error);
    });
  }

  server.on('close', () => {
    if (watcher) {
      watcher.close().catch((error) => {
        console.error('[ws] failed to close watcher', error);
      });
    }
    wss.close();
  });

  return wss;
}
