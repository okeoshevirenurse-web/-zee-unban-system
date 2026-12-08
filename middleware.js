// Vercel Edge Middleware: protect the entire site with browser Basic Auth.
// Set ZEE_SITE_PASSWORD in Vercel Environment Variables.
// The password is never embedded in public frontend files.
export const config = {
  matcher: "/:path*",
};

export function middleware(request) {
  const password = process.env.ZEE_SITE_PASSWORD;
  if (!password) {
    return new Response("Site access is not configured. Contact the site administrator on telegram @wickedmd.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const authorization = request.headers.get("authorization") || "";
  const expected = "Basic " + btoa("ZEEMAN:" + password);

  if (authorization !== expected) {
    return new Response("Password required.", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="ZEE TOOL SYSTEM", charset="UTF-8"',
        "Cache-Control": "no-store",
      },
    });
  }

  return undefined;
}
