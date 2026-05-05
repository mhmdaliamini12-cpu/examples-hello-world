// Deno Deploy Exit Node for MasterHttpRelayVPN
// Source: https://github.com/masterking32/MasterHttpRelayVPN

declare const Deno: any;

// ============================================================
// 🔐 CHANGE THIS TO A STRONG SECRET 🔐
// ============================================================
const PSK = "mhmdaliamini";
// ============================================================

const STRIP_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "proxy-connection",
  "proxy-authorization",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "x-real-ip",
  "forwarded",
  "via",
]);

function decodeBase64ToBytes(input: string): Uint8Array {
  const bin = atob(input);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function proxyRequest(request: Request, targetUrl: string): Promise<Response> {
  const headers = new Headers();
  const reqHeaders = request.headers;
  
  for (const [key, value] of reqHeaders.entries()) {
    if (!STRIP_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  }
  
  const body = request.method !== "GET" && request.method !== "HEAD" 
    ? await request.arrayBuffer() 
    : undefined;
  
  try {
    const response = await fetch(targetUrl, {
      method: request.method,
      headers: headers,
      body: body,
      redirect: "manual",
    });
    
    const responseHeaders = new Headers();
    for (const [key, value] of response.headers.entries()) {
      if (!STRIP_HEADERS.has(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    }
    
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    return new Response(`Proxy error: ${error.message}`, { status: 502 });
  }
}

async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  
  // Health check
  if (url.pathname === "/health") {
    return new Response("OK", { status: 200 });
  }
  
  // Authentication
  const authHeader = request.headers.get("X-PSK");
  if (authHeader !== PSK) {
    return new Response("Unauthorized: Invalid PSK", { status: 401 });
  }
  
  // Get target URL from query parameter
  const targetParam = url.searchParams.get("target");
  if (!targetParam) {
    return new Response("Missing 'target' parameter", { status: 400 });
  }
  
  let decodedTarget: string;
  try {
    decodedTarget = new TextDecoder().decode(decodeBase64ToBytes(targetParam));
  } catch {
    return new Response("Invalid target parameter", { status: 400 });
  }
  
  return proxyRequest(request, decodedTarget);
}

// Start the server
if (import.meta.main) {
  Deno.serve({ port: 8000 }, handleRequest);
}

// For Deno Deploy
export default { fetch: handleRequest };
