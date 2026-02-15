import express from 'express';
import { setupWebSocket } from './websocket.js';

const app = express();

const PORT = process.env.PORT || 3000;

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

setupWebSocket(server);
