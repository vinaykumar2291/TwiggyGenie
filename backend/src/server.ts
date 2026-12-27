import { createApp } from './app';
import { config } from './config';

const app = createApp();

app.listen(config.port, () => {
  console.log(`Twiggy Genie backend listening on http://localhost:${config.port}`);
  console.log(`Official MCP Streamable HTTP endpoint: http://localhost:${config.port}/mcp`);
});
