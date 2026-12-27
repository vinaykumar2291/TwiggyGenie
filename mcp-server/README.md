# Twiggy Genie Standalone MCP Server

The official TypeScript MCP SDK (`@modelcontextprotocol/sdk`) Streamable HTTP server is implemented using `McpServer` + `StreamableHTTPServerTransport` in `../backend/src/mcp/server.ts` and exposed in two ways:

1. **Integrated with the main backend API:** `http://localhost:4000/mcp`
2. **Standalone MCP server process:** `http://localhost:4001/mcp` (run `npm run dev` from this directory)

## Registered MCP Tools (8)

- `search_restaurants`
- `get_menu`
- `add_to_cart`
- `view_cart`
- `preview_order`
- `place_order`
- `track_order`
- `cancel_order`

## Authentication

Pass a Bearer token obtained from `POST http://localhost:4000/api/eval/token`:

```http
Authorization: Bearer <token>
Content-Type: application/json
Accept: application/json, text/event-stream
```
