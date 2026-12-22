/**
 * Self-hosted runs (`next start`, `next dev`) carry the room relay on /relay, so
 * multiplayer works with no second service. Serverless hosts cannot hold sockets:
 * there the client uses the Render relay or Supabase instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL) return;
  const { mountRelay } = await import("./relay");
  mountRelay();
}
