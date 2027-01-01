const headers = [["X-Content-Type-Options", "nosniff"], ["X-Frame-Options", "DENY"], ["Referrer-Policy", "strict-origin-when-cross-origin"]];
export default {
  reactStrictMode: false, // the game clock and 3D room start once
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  headers: async () => [{ source: "/:path*", headers: headers.map(([key, value]) => ({ key, value })) }],
};
