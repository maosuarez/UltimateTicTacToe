// CORS for the endpoints the desktop webview calls cross-origin. The mobile
// app sends no Origin header, so CORS does not apply to it.
const DESKTOP_ORIGINS = new Set(['tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost', 'http://localhost:1420']);

export function corsHeaders(req: Request, methods: string): Record<string, string> {
  const origin = req.headers.get('origin');
  if (!origin || !DESKTOP_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    Vary: 'Origin',
  };
}
