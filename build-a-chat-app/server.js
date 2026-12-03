import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3001;

function broadcast(wss, payload, excludeSocket = null) {
  const message = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client !== excludeSocket) {
      client.send(message);
    }
  });
}

const server = http.createServer((req, res) => {
  const filePath = path.join(__dirname, 'public', 'index.html');

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(content);
  });
});

const wss = new WebSocketServer({ server });

wss.on('connection', (socket, req) => {
  const username = new URL(req.url, 'http://localhost').searchParams.get('username');

  broadcast(wss, {
    type: 'system',
    text: `${username} joined`,
  });

  socket.on('message', (rawData) => {
    try {
      const parsed = JSON.parse(rawData.toString());
      const { username: senderUsername, text } = parsed;

      broadcast(wss, {
        type: 'chat',
        username: senderUsername,
        text,
      });
    } catch (err) {
      console.error('Invalid JSON received:', err.message);
    }
  });

  socket.on('close', () => {
    broadcast(wss, {
      type: 'system',
      text: `${username} left`,
    });
  });
});

server.listen(PORT, () => {
  console.log(`Chat server running at http://localhost:${PORT}`);
});