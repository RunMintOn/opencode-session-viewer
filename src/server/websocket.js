import chokidar from 'chokidar';
import { homedir } from 'os';
import path from 'path';
import { WebSocketServer } from 'ws';

const storageRoot = path.join(homedir(), '.local', 'share', 'opencode', 'storage');
const watchPaths = [
  path.join(storageRoot, 'project'),
  path.join(storageRoot, 'session'),
  path.join(storageRoot, 'message'),
];

const eventTypes = {
  add: 'file:add',
  change: 'file:change',
  unlink: 'file:unlink',
};

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server });
  const watcher = chokidar.watch(watchPaths, {
    ignoreInitial: true,
    persistent: true,
  });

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
      timestamp: Date.now(),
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

  watcher.on('add', (filePath) => emitFileEvent(eventTypes.add, filePath));
  watcher.on('change', (filePath) => emitFileEvent(eventTypes.change, filePath));
  watcher.on('unlink', (filePath) => emitFileEvent(eventTypes.unlink, filePath));

  watcher.on('ready', () => {
    console.log(`[ws] watching paths: ${watchPaths.join(', ')}`);
  });

  watcher.on('error', (error) => {
    console.error('[ws] watcher error', error);
  });

  server.on('close', () => {
    watcher.close().catch((error) => {
      console.error('[ws] failed to close watcher', error);
    });
    wss.close();
  });

  return wss;
}
