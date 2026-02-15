import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const watchMock = vi.fn();

class MockWebSocketServer extends EventEmitter {
  constructor(options) {
    super();
    this.options = options;
    this.clients = new Set();
    this.close = vi.fn();
  }
}

vi.mock('chokidar', () => ({
  default: {
    watch: (...args) => watchMock(...args),
  },
}));

vi.mock('ws', () => ({
  WebSocketServer: MockWebSocketServer,
}));

const { setupWebSocket } = await import('../src/server/websocket.js');

function createWatcher() {
  const handlers = new Map();

  const watcher = {
    on: vi.fn((eventName, callback) => {
      handlers.set(eventName, callback);
      return watcher;
    }),
    close: vi.fn(async () => {}),
    emit: (eventName, payload) => {
      const handler = handlers.get(eventName);
      if (handler) {
        handler(payload);
      }
    },
  };

  return watcher;
}

describe('setupWebSocket', () => {
  beforeEach(() => {
    watchMock.mockReset();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('creates websocket server and file watcher', () => {
    const watcher = createWatcher();
    watchMock.mockReturnValue(watcher);
    const server = new EventEmitter();

    const wss = setupWebSocket(server);

    expect(wss).toBeInstanceOf(MockWebSocketServer);
    expect(wss.options.server).toBe(server);
    expect(watchMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.stringContaining('/project'),
        expect.stringContaining('/session'),
        expect.stringContaining('/message'),
      ]),
      {
        ignoreInitial: true,
        persistent: true,
      }
    );
  });

  it('broadcasts file events to connected open clients', () => {
    const watcher = createWatcher();
    watchMock.mockReturnValue(watcher);
    const server = new EventEmitter();
    const wss = setupWebSocket(server);

    const openClient = {
      OPEN: 1,
      readyState: 1,
      send: vi.fn(),
    };
    const closedClient = {
      OPEN: 1,
      readyState: 3,
      send: vi.fn(),
    };

    wss.clients.add(openClient);
    wss.clients.add(closedClient);

    watcher.emit('add', '/tmp/new-file.json');

    expect(openClient.send).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(openClient.send.mock.calls[0][0]);
    expect(payload).toEqual({
      type: 'file:add',
      path: '/tmp/new-file.json',
      timestamp: expect.any(Number),
    });
    expect(closedClient.send).not.toHaveBeenCalled();
  });

  it('handles connection and server close events', async () => {
    const watcher = createWatcher();
    watchMock.mockReturnValue(watcher);
    const server = new EventEmitter();
    const wss = setupWebSocket(server);

    const wsClient = new EventEmitter();
    const request = { socket: { remoteAddress: '127.0.0.1' } };

    wss.emit('connection', wsClient, request);
    wsClient.emit('close');

    server.emit('close');

    expect(watcher.close).toHaveBeenCalledTimes(1);
    expect(wss.close).toHaveBeenCalledTimes(1);
  });
});
