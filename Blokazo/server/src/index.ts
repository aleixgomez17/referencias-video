// BLOKAZO! game server — placeholder until F10 (rooms, matchmaking and rollback relay over WebSockets).
import { createServer } from 'node:http';

const port = Number(process.env.PORT ?? 2567);
createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ name: 'blokazo-server', status: 'stub', phase: 'F10' }));
}).listen(port, () => console.log(`blokazo server stub on :${port}`));
