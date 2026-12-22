import type { APIRoute } from 'astro';
import { createAdminCookieHeader, isAdminPinConfigured, verifyAdminPinValue } from '@/lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!isAdminPinConfigured()) {
    return new Response(JSON.stringify({ ok: true, authenticated: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: { pin?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'PIN inválido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!verifyAdminPinValue(body.pin || '')) {
    return new Response(JSON.stringify({ error: 'PIN incorrecto' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const isSecure = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ ok: true, authenticated: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': createAdminCookieHeader(isSecure),
    },
  });
};
