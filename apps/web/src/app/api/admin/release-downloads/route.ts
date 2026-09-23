// Admin-only GitHub release download counts for the desktop Admin console
// (openspec change admin-console-mvp). The releases repo is private, so the
// desktop app cannot call the GitHub API itself; this route reads it with the
// server-side GITHUB_TOKEN and answers only when the caller's Supabase JWT
// (Authorization: Bearer <access token>) belongs to an admin (is_admin()).
//
// Called cross-origin from the Tauri webview, so it answers CORS preflights
// for the desktop origins only.
import { NextResponse } from 'next/server';
import { listReleases, summarizeReleaseDownloads } from '@/services/github.service';
import { supabaseService } from '@/services/supabase.service';

const DESKTOP_ORIGINS = new Set(['tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost', 'http://localhost:1420']);

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  if (!origin || !DESKTOP_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization',
    Vary: 'Origin',
  };
}

function bearerToken(req: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '');
  return match ? match[1] : null;
}

export function OPTIONS(req: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function GET(req: Request): Promise<NextResponse> {
  const headers = { ...corsHeaders(req), 'Cache-Control': 'no-store' };
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'NOT_AUTHENTICATED' }, { status: 401, headers });
  }
  if (!(await supabaseService.admin.isAdminWithToken(token))) {
    return NextResponse.json({ error: 'NOT_ADMIN' }, { status: 403, headers });
  }
  try {
    const releases = summarizeReleaseDownloads(await listReleases());
    return NextResponse.json({ releases }, { headers });
  } catch (err) {
    console.error('[api/admin/release-downloads] failed:', err);
    return NextResponse.json({ error: 'GITHUB_UNAVAILABLE' }, { status: 502, headers });
  }
}
