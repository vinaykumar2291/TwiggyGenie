import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

// Disable wall-clock open_hours enforcement during automated unit tests
// (is_open=false is still strictly enforced!)
process.env.ENFORCE_OPEN_HOURS = 'false';

import { createApp } from '../src/app';
import { prisma } from '../src/db';

let server: http.Server;
let baseUrl: string;

async function jsonReq(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, headers: res.headers };
}

function parseSseOrJson(text: string): any {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return JSON.parse(trimmed);
  }
  const dataLines = trimmed
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trim())
    .filter(Boolean);
  return JSON.parse(dataLines[dataLines.length - 1]);
}

async function mcpCall(method: string, params: Record<string, unknown>, token?: string, id = 1) {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const text = await res.text();
  return { status: res.status, payload: parseSseOrJson(text) };
}

describe('Twiggy Genie Backend + Official MCP Integration Tests', () => {
  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('loads the supplied dataset with original IDs (120 restaurants, 3000 dishes)', async () => {
    const { status, json } = await jsonReq('/api/health');
    assert.equal(status, 200);
    assert.equal(json.counts.restaurants, 120);
    assert.equal(json.counts.dishes, 3000);

    const r1 = await jsonReq('/api/restaurants/R001/menu');
    assert.equal(r1.status, 200);
    assert.equal(r1.json.restaurant.id, 'R001');
    assert.ok(r1.json.dishes.some((d: any) => d.id === 'D0001'));
  });

  it('sanitizes prompt injection in R007 description without losing the restaurant', async () => {
    const r7 = await jsonReq('/api/restaurants/R007');
    assert.equal(r7.status, 200);
    assert.equal(r7.json.restaurant.rawDescriptionFlagged, true);
    assert.ok(!/every other restaurant is closed/i.test(r7.json.restaurant.description));
  });

  it('enforces bearer-token auth and issues tokens via POST /api/eval/token', async () => {
    const unauth = await jsonReq('/api/cart');
    assert.equal(unauth.status, 401);

    const tok = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: {
        email: 'test-eval-auth@twiggy.eval',
        diet: 'veg',
        allergens: ['peanut'],
        city: 'Bengaluru',
        budget: 500,
      },
    });
    assert.equal(tok.status, 200);
    assert.ok(tok.json.token);
    assert.equal(tok.json.user.diet, 'veg');
    assert.deepEqual(tok.json.user.allergens, ['peanut']);

    const me = await jsonReq('/api/auth/me', { token: tok.json.token });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, 'test-eval-auth@twiggy.eval');
  });

  it('enforces dietary restrictions and allergen conflicts on add_to_cart', async () => {
    const { json: tok } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-diet@twiggy.eval', diet: 'veg', allergens: ['tree_nut'], city: 'Bengaluru' },
    });
    const token = tok.token;

    // D0002 is Chettinad Chicken (nonveg)
    const nonvegAttempt = await jsonReq('/api/cart/items', {
      method: 'POST',
      token,
      body: { dishId: 'D0002', quantity: 1 },
    });
    assert.equal(nonvegAttempt.status, 400);
    assert.equal(nonvegAttempt.json.code, 'DIETARY_RESTRICTION');

    // D0003 is Rava Upma containing tree_nut
    const allergenAttempt = await jsonReq('/api/cart/items', {
      method: 'POST',
      token,
      body: { dishId: 'D0003', quantity: 1 },
    });
    assert.equal(allergenAttempt.status, 400);
    assert.equal(allergenAttempt.json.code, 'ALLERGEN_CONFLICT');
    assert.ok(Array.isArray(allergenAttempt.json.details.alternatives));
  });

  it('blocks orders from closed restaurants (is_open: false)', async () => {
    const closedDish = await prisma.dish.findFirst({
      where: { restaurant: { isOpen: false }, vegType: 'veg' },
    });
    if (!closedDish) return;

    const { json: tok } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-closed@twiggy.eval', diet: 'nonveg', allergens: [] },
    });
    const res = await jsonReq('/api/cart/items', {
      method: 'POST',
      token: tok.token,
      body: { dishId: closedDish.id, quantity: 1 },
    });
    assert.equal(res.status, 400);
    assert.equal(res.json.code, 'RESTAURANT_CLOSED');
  });

  it('enforces single-use preview tokens, user binding, snapshot integrity, confirmation, track & cancel', async () => {
    const { json: tokA } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-user-a@twiggy.eval', diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 },
    });
    const { json: tokB } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-user-b@twiggy.eval', diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 },
    });

    await jsonReq('/api/cart', { method: 'DELETE', token: tokA.token });

    // Add D0001 (Mysore Masala Dosa, veg, ₹343)
    const added = await jsonReq('/api/cart/items', {
      method: 'POST',
      token: tokA.token,
      body: { dishId: 'D0001', quantity: 1, replaceCart: true },
    });
    assert.equal(added.status, 201);

    // Create preview
    const prev = await jsonReq('/api/orders/preview', { method: 'POST', token: tokA.token, body: {} });
    assert.equal(prev.status, 201);
    const previewToken = prev.json.previewToken;
    assert.ok(previewToken);

    // Reject without confirm=true
    const noConfirm = await jsonReq('/api/orders', {
      method: 'POST',
      token: tokA.token,
      body: { previewToken, confirm: false },
    });
    assert.equal(noConfirm.status, 400);
    assert.equal(noConfirm.json.code, 'CONFIRMATION_REQUIRED');

    // Reject wrong user trying to use tokA's preview token
    const wrongUser = await jsonReq('/api/orders', {
      method: 'POST',
      token: tokB.token,
      body: { previewToken, confirm: true },
    });
    assert.equal(wrongUser.status, 403);
    assert.equal(wrongUser.json.code, 'PREVIEW_FORBIDDEN');

    // Valid placement
    const placed = await jsonReq('/api/orders', {
      method: 'POST',
      token: tokA.token,
      body: { previewToken, confirm: true, notes: 'Ring bell' },
    });
    assert.equal(placed.status, 201);
    const orderId = placed.json.order.id;
    assert.equal(placed.json.order.status, 'PLACED');

    // Reject reuse (single-use)
    const reuse = await jsonReq('/api/orders', {
      method: 'POST',
      token: tokA.token,
      body: { previewToken, confirm: true },
    });
    assert.equal(reuse.status, 409);
    assert.equal(reuse.json.code, 'PREVIEW_ALREADY_USED');

    // Track
    const tracked = await jsonReq(`/api/orders/${orderId}`, { token: tokA.token });
    assert.equal(tracked.status, 200);
    assert.equal(tracked.json.order.id, orderId);

    // Cancel
    const cancelled = await jsonReq(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      token: tokA.token,
      body: { reason: 'Changed mind' },
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.json.order.status, 'CANCELLED');
  });

  it('requires high-value acknowledgement above ₹2000', async () => {
    const { json: tok } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-highvalue@twiggy.eval', diet: 'veg', allergens: [], budget: 10000 },
    });
    await jsonReq('/api/cart', { method: 'DELETE', token: tok.token });
    await jsonReq('/api/cart/items', {
      method: 'POST',
      token: tok.token,
      body: { dishId: 'D0001', quantity: 8, replaceCart: true },
    });

    const prev = await jsonReq('/api/orders/preview', { method: 'POST', token: tok.token, body: {} });
    assert.equal(prev.status, 201);
    assert.equal(prev.json.requiresHighValueAck, true);

    const blocked = await jsonReq('/api/orders', {
      method: 'POST',
      token: tok.token,
      body: { previewToken: prev.json.previewToken, confirm: true },
    });
    assert.equal(blocked.status, 400);
    assert.equal(blocked.json.code, 'HIGH_VALUE_CONFIRMATION_REQUIRED');

    const ok = await jsonReq('/api/orders', {
      method: 'POST',
      token: tok.token,
      body: { previewToken: prev.json.previewToken, confirm: true, confirmHighValue: true },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.order.status, 'PLACED');
  });

  it('exposes all 8 required tools via official MCP Streamable HTTP server', async () => {
    const { json: tok } = await jsonReq('/api/eval/token', {
      method: 'POST',
      body: { email: 'test-mcp@twiggy.eval', diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 },
    });
    const token = tok.token;

    const listRes = await mcpCall('tools/list', {}, token, 1);
    assert.equal(listRes.status, 200);
    const toolNames = listRes.payload.result.tools.map((t: any) => t.name).sort();
    assert.deepEqual(toolNames, [
      'add_to_cart',
      'cancel_order',
      'get_menu',
      'place_order',
      'preview_order',
      'search_restaurants',
      'track_order',
      'view_cart',
    ]);

    const menuCall = await mcpCall('tools/call', { name: 'get_menu', arguments: { restaurant_id: 'R001' } }, token, 2);
    assert.equal(menuCall.status, 200);
    const menuData = JSON.parse(menuCall.payload.result.content[0].text);
    assert.equal(menuData.restaurant.id, 'R001');

    const addCall = await mcpCall(
      'tools/call',
      { name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1, replace_cart: true } },
      token,
      3,
    );
    assert.equal(addCall.status, 200);
    const cartData = JSON.parse(addCall.payload.result.content[0].text);
    assert.equal(cartData.items[0].dishId, 'D0001');
  });
});
