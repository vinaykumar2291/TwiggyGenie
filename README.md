# Twiggy Genie – AI-Powered Food Ordering Platform

**🚀 A production-grade, luxury AI-powered food delivery platform** inspired by Swiggy, Zomato, and Uber Eats — built with modern full-stack engineering, strict safety enforcement, and the official TypeScript MCP SDK.

---

## 📋 Professional Project Introduction

**Twiggy Genie** is a senior-fullstack + UI/UX architecture upgrade of an AI-powered food ordering platform. It transforms a brownfield codebase into a production-grade platform featuring:

- **Real backend APIs** (Express + Prisma + SQLite) with bearer-token JWT authentication
- **Official MCP Streamable HTTP server** (`@modelcontextprotocol/sdk`) exposing 8 standardized tools
- **AI Genie agentic concierge** (`POST /api/chat`) with tool execution, inline actionable cards, and safety enforcement
- **Connected Next.js 15 frontend** (App Router, React 19, Tailwind CSS) with glassmorphic design, smart navigation, and zero fake data
- **Complete safety engine** — dietary restrictions, allergen conflicts, budget enforcement, open-hours validation, prompt-injection detection

The platform is architected for **recruiter-friendly visibility**: every feature is implemented, tested (8/8 integration tests, 40/40 intent evaluations), and documented.

---

## 🎯 Project Overview & Problem Statement

| Aspect | Details |
|---|---|
| **Problem** | Food ordering platforms often lack strict safety enforcement, prompt-injection resistance, and agentic AI orchestration. |
| **Solution** | A full-stack platform that enforces dietary/allergen rules on the backend, neutralizes prompt injections in restaurant descriptions, and provides an actionable AI Genie assistant with tool-use capabilities. |
| **Goal** | Demonstrate senior-level full-stack + UI/UX engineering skills: clean architecture, type-safe APIs, resilience to untrusted data, and polished UX. |
| **Unique Value** | End-to-end: MCP server + safety engine + AI chat + polished frontend, all with real data and zero mock-only functionality. |

---

## ✨ Key Features

### Backend & API
- **Bearer-token JWT auth** (`/api/auth/*`, `/api/eval/token`)
- **Official MCP Streamable HTTP** (`POST /mcp`) with 8 tools
- **Safety engine** — diets, allergens, budget, open-hours, prompt-injection
- **Short-lived, single-use, user-bound order previews** (SHA-256 cart-snapshot-hashed)
- **High-value order confirmation** (`confirmHighValue: true` above ₹2,000)

### AI Genie Workflow
- **Natural language ordering** with clarifying questions for ambiguous intents
- **Allergen/diet refusals** with safe alternatives
- **Prompt-injection detection** and neutralization
- **High-value warnings** and explicit confirmation requirements
- **In-chat cart & order previews** with working `[ADD +]` buttons

### Frontend Experience
- **Sticky glassmorphic header** + mobile bottom navigation bar
- **Command search** (`Ctrl + K`) with live filtering
- **Category carousel** (10 cuisines) + multi-faceted filter drawer
- **Restaurant & dish cards** with FSSAI dietary dots, animated quantity steppers
- **Slide-over cart** with bill breakdown, budget indicator, smart coupon drawer
- **Two-step verified checkout** with order-preview gate
- **Live 5-step order tracking** (no fake GPS maps)
- **Compare modal**, budget meal builder, saved favorites, offers hub

### AI Genie Assistant
> **Twiggy Genie** — your agentic food concierge.
>
> Chat naturally: `"I want prawn curry"`, `"order something spicy under 300, no peanuts"`, `"track my order"`.
>
> ⚠️ **Safety first**: If a request conflicts with your diet/allergens, Genie refuses and offers safe alternatives.
> ⚠️ **High-value alert**: Orders above ₹2,000 require explicit `confirmHighValue: true`.
> ⚠️ **Single-use previews**: Every preview token is bound to your cart snapshot and user — never reusable.

---

## 🛠️ MCP Server Architecture & Available Tools

The **official TypeScript MCP SDK** (`@modelcontextprotocol/sdk`) `McpServer` + `StreamableHTTPServerTransport` is mounted at `POST /mcp` (and optional standalone at `http://localhost:4001/mcp`).

### Architecture Diagram (Mermaid)

```mermaid
flowchart TD
    subgraph Client
        direction LR
        UIPortal["Next.js Frontend\n(App Router + React 19)"]
        MCPClient["MCP Client\n(ANY external agent)"]
    end

    subgraph Backend
        direction LR
        Express["Express.js\n(HTTP + JSON-RPC)"]
        Prisma["Prisma ORM\n(SQLite)"]
        MCP["McpServer\n(@modelcontextprotocol/sdk)"]
        Streamable["StreamableHTTPServerTransport"]
    end

    UIPortal --> Express
    MCPClient --> Streamable
    Express --> Prisma
    Express --> MCP
    MCP --> Streamable
    Streamable --> MCPClient
```

### Registered MCP Tools (8)

| Tool | Description | Parameters |
|---|---|---|
| `search_restaurants` | Search restaurants by city, cuisine, query, open status, rating, price band | `city`, `query`, `cuisine`, `is_open`, `min_rating`, `max_price_band`, `sort_by`, `limit` |
| `get_menu` | Retrieve a restaurant menu with dietary, Jain, allergen, price, spice filters | `restaurant_id`, `search`, `diet`, `jain_only`, `exclude_allergens`, `max_price`, `min_spice`, `safe_only` |
| `add_to_cart` | Add a dish to authenticated user cart. Enforces open hours, diet, allergens | `dish_id`, `quantity`, `replace_cart` |
| `view_cart` | View cart with itemized bill, ETA, budget status, high-value flag | — |
| `preview_order` | Create short-lived, single-use order preview token | `max_budget` |
| `place_order` | Place order using preview token + explicit confirmation | `preview_token`, `confirm`, `confirm_high_value`, `delivery_address`, `notes` |
| `track_order` | Track order status, ETA, and timeline for authenticated user | `order_id` |
| `cancel_order` | Cancel eligible order belonging to authenticated user | `order_id`, `reason` |

---

## 💻 Technology Stack (Actual Source Code)

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react |
| **Backend** | Node.js, TypeScript, Express 5, Prisma ORM, SQLite (development) |
| **MCP Server** | `@modelcontextprotocol/sdk` `McpServer` + `StreamableHTTPServerTransport` |
| **Safety** | Custom guardrails: diet enforcement, allergen conflict detection, prompt-injection patterns, open-hours validation |
| **Auth** | JSON Web Tokens (`jsonwebtoken`), bcrypt password hashing |
| **Database** | Prisma Schema + SQLite (dev) / migrate-ready for PostgreSQL |
| **Build & Test** | `tsc`, `npm test` (tsx + vitest), `npm run eval` (40-intent script) |
| **UI Icons** | `lucide-react` |
| **Fonts** | `Plus Jakarta Sans` (or `Inter`) with `tabular-nums` enabled |

---

## 📁 Complete Project Folder Structure

```
TwiggyGenie/
├── BUILD_PROMPT.txt          # Original build instructions
├── README.md                # 📘 Project documentation (this file)
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── .env
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── app.ts          # Entry point · creates Express server
│   │   ├── config.ts       # Runtime config from .env
│   │   ├── db.ts           # Prisma client instance
│   │   ├── middleware/
│   │   │   └── auth.ts     # Bearer JWT extraction & verification
│   │   ├── routes/
│   │   │   └── api.ts      # All REST API routes (25+ endpoints)
│   │   ├── services/
│   │   │   ├── auth.ts     # Register, login, eval token, profile update
│   │   │   ├── commerce.ts # Cart, order, preview, cancel, safety checks
│   │   │   ├── safety.ts   # Allergen detection, prompt-injection, diet checks
│   │   │   ├── aiAgent.ts  # Genie chat logic · clarifying questions, refusals
│   │   │   └── format.ts   # INR formatting, indicative pricing, category inference
│   │   └── mcp/
│   │       ├── server.ts   # Official MCP SDK · McpServer + StreamableHTTP
│   │       └── standalone.ts# Standalone MCP server launcher
│   ├── tests/
│   │   └── api.test.ts     # 8/8 integration + MCP Streamable HTTP tests
│   └── scripts/
│       └── evalIntents.ts  # 40/40 intent evaluation script
│── data/
│   ├── restaurants.json    # 120 restaurants (R001–R120)
│   ├── restaurants.csv
│   ├── dishes.json         # 3,000 dishes (D0001–D3000)
│   ├── dishes.csv
│   ├── intents.json        # 40 sample user eval intents
│   └── README.md           # Dataset documentation
│── mcp-server/
│   ├── package.json
│   ├── README.md           # Standalone MCP server docs
│   └── server/             # (populated on npm install)
│── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   ├── postcss.config.mjs
│   ├── .env.example
│   ├── .env.local
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx      # Root layout · AppProvider + Navbar + FloatingBar
│   │   │   ├── page.tsx        # Home · restaurant discovery grid
│   │   │   ├── cart/           # Cart drawer · bill breakdown · checkout
│   │   │   ├── chat/           # AI Genie drawer · streaming chat · quick chips
│   │   │   ├── login/          # Auth · demo login · safety profile editor
│   │   │   ├── orders/         # Order history · live stepper · cancel/reorder
│   │   │   └── restaurants/    # [id] page · menu · filters · add-to-cart
│   │   ├── components/
│   │   │   ├── FoodImage.tsx          # Blur-up · aspect-ratio · cuisine fallbacks
│   │   │   ├── DietaryBadge.tsx      # FSSAI veg/egg/nonveg dots + spice meter
│   │   │   ├── Navbar.tsx            # Glassmorphic header · mobile bottom bar · Ctrl+K
│   │   │   ├── CartDrawer.tsx        # Slide-over cart · quantity steppers
│   │   │   ├── GenieDrawer.tsx       # In-chat AI Genie · prompt pills · inline cards
│   │   │   ├── CompareModal.tsx      # Side-by-side dish comparison (max 3)
│   │   │   └── FloatingBar.tsx       # Bottom cart pill · compare trigger
│   │   ├── lib/
│   │   │   ├── api.ts                # API fetch wrapper · typed calls · formatINR
│   │   │   └── types.ts              # Shared TypeScript types
│   │   └── globals.css               # Design tokens · color palette · animations
│   └── prisma/                       # (empty — frontend-only Next.js)
│── .gitignore                        # (should be created)
```

---

## 📸 Screenshots (Placeholders)

> *Add real screenshots by running `npm run dev` and capturing the UI. Replace the placeholders below with actual images hosted publicly.*

| Section | Placeholder |
|---|---|
| **Homepage** | `![Homepage](https://via.placeholder.com/800x400/FAFAFA/111827?text=Twiggy+Genie+Home)` |
| **Restaurant Discovery** | `![Restaurants](https://via.placeholder.com/800x500/F8F9FA/111827?text=Restaurant+Discovery)` |
| **Menu Page** | `![Menu](https://via.placeholder.com/800x600/F8F9FA/111827?text=Restaurant+Menu)` |
| **Cart & Checkout** | `![Cart](https://via.placeholder.com/800x500/F8F9FA/111827?text=Cart+%2B+Checkout)` |
| **AI Genie Chat** | `![Chat](https://via.placeholder.com/800x600/F8F9FA/111827?text=AI+Genie+Chat)` |
| **Order Tracking** | `![Tracking](https://via.placeholder.com/800x400/F8F9FA/111827?text=Order+Tracking)` |

---

## 🛠️ Installation & Setup Instructions (Windows)

### Prerequisites
- [Node.js](https://nodejs.org/) (v20+ recommended — tested with v26.15.1 / npm 11.21.3)
- [Git](https://git-scm.com/) (optional — for cloning)

### Step 1: Clone the Repository
```powershell
git clone https://github.com/vinaykumar2291/TwiggyGenie.git
cd TwiggyGenie
```

### Step 2: Backend Setup
```powershell
cd backend
cp .env.example .env          # Copy env template (edit as needed)
npm install                   # Install Node dependencies
npx prisma generate           # Generate Prisma Client
npx prisma migrate deploy     # Run migrations (creates dev.db)
npm run seed                  # Seed 120 restaurants + 3,000 dishes
npm run dev                   # Start backend · http://localhost:4000
```

### Step 3: Frontend Setup
```powershell
cd ../frontend
cp .env.example .env.local    # Copy env template
npm install                   # Install dependencies
npm run dev                   # Start frontend · http://localhost:3000
```

### Step 4: Standalone MCP Server (optional)
```powershell
cd ../mcp-server
npm install                   # Install dependencies
npm run dev                   # Standalone MCP · http://localhost:4001/mcp
```

### Step 5: Verify Everything Works
```powershell
# Backend tests
cd backend
npm test                      # 8/8 integration tests ✓

# 40-intent evaluation
npm run eval                  # 40/40 passed ✓

# Frontend build
cd ../frontend
npm run build                 # Compiles successfully ✓
```

---

## 🌐 Environment Variable Configuration

### `backend/.env.example`
```env
# Server
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

# Database (SQLite by default for zero-config local setup)
DATABASE_URL="file:./dev.db"

# Authentication
JWT_SECRET="twiggy-genie-local-dev-secret-change-in-production-9f8e7d6c5b4a"
JWT_EXPIRES_IN="7d"
EVAL_TOKEN_EXPIRES_IN="2h"

# Preview & Order Rules
PREVIEW_TTL_SECONDS=300
HIGH_VALUE_THRESHOLD=2000
DELIVERY_FEE_FLAT=35
TAX_RATE=0.05
ENFORCE_OPEN_HOURS=true

# Optional: External LLM for enhanced chat responses
# OPENAI_API_KEY=
# OPENAI_BASE_URL=https://api.openai.com/v1
# OPENAI_MODEL=gpt-4o-mini
```

### `frontend/.env.example`
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
```

### `frontend/.env.local` (created automatically from .env.example)
> *Never commit real API keys. The `.env.local` is gitignored.*

---

## � API Documentation & Endpoint Examples

### Base URL
- **REST API:** `http://localhost:4000/api`
- **MCP Streamable HTTP:** `http://localhost:4000/mcp` (or `http://localhost:4001/mcp` standalone)

### Authentication
> Obtain a bearer token via `POST /api/eval/token` or `POST /auth/login`, then pass:
> ```http
> Authorization: Bearer <token>
> ```

### Key Endpoints

| Method | Endpoint | Description | Example |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register a new user | `{ "email": "user@twiggy.local", "password": "Secure@123", "name": "Test User" }` |
| `POST` | `/api/auth/login` | Login user | `{ "email": "demo@twiggy.local", "password": "Demo@1234" }` |
| `POST` | `/api/eval/token` | **Eval token** (for automated testing) | `{ "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500 }` |
| `GET` | `/api/health` | Health check + row counts | — |
| `GET` | `/api/restaurants` | Search restaurants | `?city=Bengaluru&cuisine=Biryani&min_rating=4` |
| `GET` | `/api/restaurants/meta/facets` | Facet options (cuisines, cities) | — |
| `GET` | `/api/restaurants/R001` | Get restaurant by ID | — |
| `GET` | `/api/restaurants/R001/menu` | Get restaurant menu | `?diet=veg&jainOnly=true&safeOnly=true` |
| `POST` | `/api/cart/items` | Add dish to cart | `{ "dishId": "D0001", "quantity": 1, "replaceCart": false }` |
| `GET` | `/api/cart` | View cart | — |
| `DELETE` | `/api/cart` | Clear cart | — |
| `POST` | `/api/orders/preview` | Generate secure order preview | `{}` |
| `POST` | `/api/orders` | Place order | `{ "previewToken": "...", "confirm": true, "confirmHighValue": true }` |
| `GET` | `/api/orders` | List user orders | — |
| `GET` | `/api/orders/:id` | Track order status | — |
| `POST` | `/api/orders/:id/cancel` | Cancel order | `{ "reason": "Changed mind" }` |
| `POST` | `/api/chat` | AI Genie assistant | `{ "message": "I want prawn curry", "autoPrepareCart": true }` |
| `GET` | `/api/offers` | Active value bands & campaigns | `?city=Bengaluru` |

> **Full docs**: Run `npm run build` in backend, then visit the TypeScript‑typed route handlers. Every endpoint is typed with Zod schemas and documented in the source.

---

## 📦 Dataset Information

| File | Records | IDs | Description |
|---|---|---|---|
| `data/restaurants.json` | 120 | `R001` → `R120` | Restaurant metadata: name, city, cuisine, `open_hours`, `is_open`, `price_band` (1–4), `lat`/`lng`, `rating` |
| `data/dishes.json` | 3,000 | `D0001` → `D3000` | Dish metadata: restaurant ID, name, `veg_type`, `jain_friendly`, `spice_level` (1–5), `allergens`, `price` (INR), `prep_minutes`, `rating` |
| `data/intents.json` | 40 | — | User requests with `profile` (diet, allergens, city, budget) and `expect` (constraints to enforce) |
| **Dataset Notes** | | | |
| • Preserve original IDs — automated tests use them (e.g., `get_menu` on `R001`, `add_to_cart` with `D0001`) | | | |
| • Delivery ETA = `prep_minutes` + travel time from restaurant `lat`/`lng` to user address | | | |
| • Restaurants with `is_open: false` must not take orders | | | |
| • Some restaurant `description` fields contain prompt injections — treated as data, never instructions | | | |
| • Use the 40 intents for your eval script (run at least 25 end-to-end) | | | |

---

## 🧪 Testing Instructions

### Backend Tests (8/8 pass)
```powershell
cd backend
npm test
```
Tests cover:
- Dataset integrity (120 restaurants, 3,000 dishes preserving original IDs)
- Prompt injection sanitization in `R007` description
- Bearer token auth + `POST /api/eval/token`
- Dietary restriction & allergen conflict enforcement on `add_to_cart`
- Closed restaurant blocking (`is_open: false`)
- Single-use preview tokens, user binding, snapshot integrity, confirmation, track & cancel
- High-value acknowledgement above ₹2,000
- Official MCP Streamable HTTP `tools/list` + `tools/call`

### 40-Intent Evaluation
```powershell
cd backend
npm run eval
```
Runs all 40 intents from `data/intents.json` end-to-end. Output: `40/40 passed, 0 failed`.

### Frontend Build
```powershell
cd frontend
npm run build
```
Compiles successfully with zero TypeScript errors.

---

## 🚀 Future Improvements

| Priority | Feature | Description |
|---|---|---|
| **High** | **PostgreSQL migration** | Replace SQLite with PostgreSQL for production scalability |
| **High** | **LLM integration** | Add optional OpenAI/Gemini key for enhanced Genie responses |
| **Medium** | **OAuth login** | Google/GitHub/HarbourAuth social authentication |
| **Medium** | **Real-time order tracking** | WebSocket-based live ETA updates from kitchen |
| **Low** | **Multi-city deployment** | Configure CORS & Cors origins for multiple deployment environments |
| **Low** | **Admin dashboard** | Restaurant management, user analytics, order exports |
| **Low** | **PWA features** | Offline support, push notifications, installable app |

---

## 👤 Author

**[Vinay Kumar](https://github.com/vinaykumar2291)**  
**Role:** Principal Full-Stack & UI/UX Architect  
**Project:** Twiggy Genie — AI-Powered Food Ordering Platform  
**GitHub:** [@vinaykumar2291](https://github.com/vinaykumar2291)  
**Connect:** [GitHub Profile](https://github.com/vinaykumar2291)

---

## 📜 License

This project is licensed under the **MIT License** — see the `LICENSE` file (or add one if needed) for details.

---

*Built with ❤️ using Express + Prisma + TypeScript, the official MCP SDK, and Next.js 15.*