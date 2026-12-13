const api = process.env.API_INTERNAL_URL || "http://127.0.0.1:8100";
const config = {
  output: "standalone",
  poweredByHeader: false,
  allowedDevOrigins: ["*.openai.org", "*.chatgpt.com", "*.oaiusercontent.com"],
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: api + "/api/v1/:path*" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" +
              (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'" +
              (process.env.NODE_ENV === "development" ? " ws: wss:" : "") +
              "; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          ...(process.env.SECURE_COOKIES === "true"
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
            : []),
        ],
      },
    ];
  },
};
export default config;
