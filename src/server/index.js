import express from 'express';
import cors from 'cors';
import { setupWebSocket } from './websocket.js';
import { scan } from './scanner.js';

const app = express();
app.use(cors());

const PORT = process.env.PORT || 3000;

let cachedData = null;
let isScanning = false;
let pendingScans = [];

async function getAggregatedData(forceRefresh = false) {
  if (cachedData && !forceRefresh) {
    return cachedData;
  }

  if (isScanning) {
    return new Promise((resolve, reject) => {
      pendingScans.push({ resolve, reject });
    });
  }

  isScanning = true;
  try {
    console.log('[server] Starting directory scan...');
    const start = Date.now();
    cachedData = await scan();
    const duration = Date.now() - start;
    console.log(`[server] Scan complete in ${duration}ms`);
    
    const resolveAll = (data) => {
      while (pendingScans.length > 0) {
        pendingScans.shift().resolve(data);
      }
    };
    resolveAll(cachedData);
    return cachedData;
  } catch (error) {
    const rejectAll = (err) => {
      while (pendingScans.length > 0) {
        pendingScans.shift().reject(err);
      }
    };
    rejectAll(error);
    throw error;
  } finally {
    isScanning = false;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/projects', async (_req, res) => {
  try {
    const data = await getAggregatedData();
    res.json(data.projects);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

app.get('/api/sessions', async (req, res) => {
  const { projectId } = req.query;
  if (!projectId) {
    return res.status(400).json({ error: 'projectId is required' });
  }
  
  try {
    const data = await getAggregatedData();
    const sessions = data.sessions.filter(s => s.projectID === projectId);
    res.json(sessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

app.get('/api/messages', async (req, res) => {
  const { sessionId } = req.query;
  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId is required' });
  }
  
  try {
    const data = await getAggregatedData();
    const messages = data.messages.filter(m => m.sessionID === sessionId);
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on port ${PORT}`);
});

const wss = setupWebSocket(server);

// Invalidate cache on file changes
import chokidar from 'chokidar';
import os from 'os';
import path from 'path';
const STORAGE_ROOT = path.join(os.homedir(), ".local", "share", "opencode", "storage");
chokidar.watch(STORAGE_ROOT, { ignoreInitial: true }).on('all', () => {
  console.log('[server] Storage changed, invalidating cache...');
  cachedData = null;
});
