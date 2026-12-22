import type { APIRoute } from 'astro';
import { createCooldownCookieHeader } from '@/lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const isSecure = new URL(request.url).protocol === 'https:';
  const untilMs = Date.now() + 5000;

  return new Response(
    JSON.stringify({ ok: true, cooldownMs: 5000, cooldownUntilMs: untilMs }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': createCooldownCookieHeader(untilMs, isSecure),
      },
    }
  );
};
