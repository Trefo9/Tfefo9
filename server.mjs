import http from 'node:http';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');

try {
  const env = await readFile(path.join(root, '.env'), 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
} catch {}

const port = Number(process.env.PORT || 5173);
const priceCents = Math.max(100, Number(process.env.PRICE_CENTS || 499));
const stripeKey = process.env.STRIPE_SECRET_KEY || '';
const analysisEnabled = process.env.ANALYSIS_ENABLED === 'true';

function requestBase(req) {
  if (process.env.BASE_URL) return process.env.BASE_URL.replace(/\/$/, '');
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers.host || `localhost:${port}`;
  return `${protocol}://${host}`;
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function stripeRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { authorization: `Bearer ${stripeKey}`, ...(options.headers || {}) },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || 'Stripe request failed');
  return body;
}

const server = http.createServer(async (req, res) => {
  const baseUrl = requestBase(req);
  const url = new URL(req.url, baseUrl);

  if (req.method === 'POST' && url.pathname === '/api/create-checkout-session') {
    if (!analysisEnabled) {
      return sendJson(res, 503, { error: 'Checkout is paused until video analysis is connected.' });
    }
    if (!stripeKey || stripeKey.includes('replace_me')) {
      return sendJson(res, 503, { error: 'Stripe is not connected yet. Add a Stripe test secret key to .env.' });
    }
    try {
      const body = new URLSearchParams();
      body.set('mode', 'payment');
      body.set('success_url', `${baseUrl}/payment-success.html?session_id={CHECKOUT_SESSION_ID}`);
      body.set('cancel_url', `${baseUrl}/payment-cancelled.html`);
      body.set('line_items[0][quantity]', '1');
      body.set('line_items[0][price_data][currency]', 'usd');
      body.set('line_items[0][price_data][unit_amount]', String(priceCents));
      body.set('line_items[0][price_data][product_data][name]', 'Truthscan video review');
      body.set('line_items[0][price_data][product_data][description]', 'Astra 6.3 observable-cue review. Not a lie detector.');
      const session = await stripeRequest('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      });
      return sendJson(res, 200, { id: session.id, url: session.url });
    } catch (error) {
      return sendJson(res, 502, { error: error.message });
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/verify-checkout-session') {
    if (!stripeKey || stripeKey.includes('replace_me')) {
      return sendJson(res, 503, { error: 'Stripe is not connected yet.' });
    }
    const sessionId = url.searchParams.get('id') || '';
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
      return sendJson(res, 400, { error: 'Invalid checkout session.' });
    }
    try {
      const session = await stripeRequest(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
      return sendJson(res, 200, {
        paid: session.payment_status === 'paid',
        amountTotal: session.amount_total,
        currency: session.currency,
      });
    } catch (error) {
      return sendJson(res, 502, { error: error.message });
    }
  }

  const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const file = path.resolve(publicDir, `.${requested}`);
  if (!file.startsWith(`${publicDir}${path.sep}`)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  try {
    await access(file);
    const content = await readFile(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(content);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Interview review prototype listening on port ${port}`);
});
