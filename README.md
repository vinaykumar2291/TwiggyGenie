# Twiggy Genie — AI-Powered Food Ordering & Official MCP Server

A full-stack food-ordering application inspired by Swiggy and Zomato, powered by **Express + Prisma + SQLite**, the **official TypeScript MCP SDK (`@modelcontextprotocol/sdk`) over Streamable HTTP**, an AI ordering workflow with strict safety guardrails, and a connected **Next.js + React + Tailwind CSS** frontend.

## Project Structure

- `backend/` — Node.js, TypeScript, Express, Prisma ORM, SQLite database, JWT bearer auth, safety engine, AI ordering assistant, REST APIs, official MCP Streamable HTTP endpoint (`/mcp`), seed script, intent eval runner, and integration tests.
- `frontend/` — Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS responsive frontend connected to live backend APIs.
- `mcp-server/` — Standalone launcher & documentation for the official MCP Streamable HTTP server (`http://localhost:4001/mcp`).
- `data/` — Original supplied datasets (preserved unmodified): 120 restaurants (`R001`–`R120`), 3,000 dishes (`D0001`–`D3000`), and 40 eval intents.

## Features Implemented

- **Dataset Integrity**: Seeds all 120 restaurants and 3,000 dishes preserving original IDs (`R001`, `D0001`, etc.).
- **Authentication**: Bearer-token JWT auth (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/profile`) and `POST /api/eval/token` for automated evaluation profiles.
- **Official MCP Streamable HTTP Server** (`@modelcontextprotocol/sdk` `McpServer` + `StreamableHTTPServerTransport`) exposing all 8 tools:
  - `search_restaurants`
  - `get_menu`
  - `add_to_cart`
  - `view_cart`
  - `preview_order`
  - `place_order`
  - `track_order`
  - `cancel_order`
- **Backend Safety Enforcement**:
  - Dietary restrictions (`veg`, `jain`, `egg`, `nonveg`)
  - Allergen conflict blocking with safe alternatives
  - Budget limit enforcement
  - Restaurant `is_open` and `open_hours` (IST) enforcement
  - Prompt-injection detection & sanitization on untrusted restaurant descriptions (e.g., `R007`)
  - Short-lived (5 min), single-use, user-bound, SHA-256 cart-snapshot-hashed order previews
  - Explicit `confirm: true` and high-value acknowledgement (`confirmHighValue: true` above ₹2,000)
  - Full revalidation inside a Prisma transaction before creating an order
- **AI Ordering Workflow (`POST /api/chat`)**: Handles natural language ordering, clarifying questions for ambiguous intents, allergen/diet refusals with safe alternatives, prompt-injection defense, high-value warnings, and secure order preview generation without auto-placing orders.
- **Connected Next.js Frontend**:
  - `/` — Restaurant Discovery (city, cuisine, search, rating, price band, open now, sort)
  - `/restaurants/[id]` — Menu with diet/jain/allergen/price/safe-for-me filters and real Add-to-Cart
  - `/cart` — Cart, bill breakdown, budget indicator, countdown preview token, high-value checkbox, explicit order placement
  - `/orders` — Order history, live status stepper, real cancellation
  - `/chat` — Genie AI assistant with sample intents, refusal cards, injection shield badges, and inline preview confirmation
  - `/login` — Sign in, Register, Quick Demo Login (`demo@twiggy.local` / `Demo@1234`), and Safety Profile editor

## Setup & Run Instructions

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy   # or: npx prisma migrate dev --name init
npm run seed
npm run dev                 # http://localhost:4000 (MCP at /mcp)
```

### 2. Standalone MCP Server (optional)

```bash
cd mcp-server
npm run dev                 # http://localhost:4001/mcp
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

### 4. Tests & 40-Intent Evaluation

```bash
cd backend
npm run build
npm test                    # 8/8 integration & MCP Streamable HTTP tests
npm run eval                # 40/40 intent evaluations from data/intents.json
```

> **Note:** `ENFORCE_OPEN_HOURS=true` is enabled by default in `backend/.env`. When testing outside 10:00–23:00 IST, set `ENFORCE_OPEN_HOURS=false` (restaurant `is_open: false` is always enforced regardless).

## Demo Credentials

- **Email:** `demo@twiggy.local`
- **Password:** `Demo@1234`
- **Profile:** Vegetarian, allergic to `peanut`, Bengaluru, budget ₹500
