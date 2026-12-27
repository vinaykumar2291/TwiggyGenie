import cors from 'cors';
import express from 'express';
import { config } from '../config';
import { handleMcpHttpRequest } from './server';

const mcpPort = Number(process.env.MCP_PORT || 4001);
const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'twiggy-genie-mcp-server', endpoint: '/mcp' });
});

app.all('/mcp', (req, res) => {
  void handleMcpHttpRequest(req, res);
});

app.listen(mcpPort, () => {
  console.log(`Twiggy Genie standalone MCP Streamable HTTP server listening on http://localhost:${mcpPort}/mcp`);
  console.log(`Using database from backend config (enforceOpenHours=${config.enforceOpenHours})`);
});
