/**
 * MongoDB connection manager.
 *
 * - Connects lazily (safe for Vercel serverless, where each instance
 *   establishes its own pooled connection via mongoose's built-in caching).
 * - Optionally pings MongoDB on a fixed interval (MONGO_KEEP_ALIVE_INTERVAL_MS)
 *   so Atlas free-tier clusters stay awake instead of going to sleep.
 */

import mongoose from "mongoose";

let keepAliveTimer = null;
let connectedOnce = false;

/**
 * Connect to MongoDB using MONGO_URI.
 * Reuses the existing connection when already open (mongoose caches it).
 */
export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error("MONGO_URI is not set. Copy .env.example to .env and fill it in.");
  }

  // States: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
  });

  connectedOnce = true;
  console.log("[db] MongoDB connected");

  mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
  mongoose.connection.on("error", err => console.error("[db] MongoDB error:", err.message));

  startKeepAlive();

  return mongoose.connection;
}

/**
 * Express middleware that guarantees a DB connection before each request.
 * On serverless the connection is cached by mongoose, so this is cheap.
 */
export async function ensureDB(_req, _res, next) {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("[db] Connection failed:", err.message);
    next(err);
  }
}

/**
 * Periodically ping MongoDB so free-tier clusters do not idle to sleep.
 * Interval comes from MONGO_KEEP_ALIVE_INTERVAL_MS (milliseconds).
 * Set it to 0 or leave it empty to disable the keep-alive ping.
 */
function startKeepAlive() {
  if (keepAliveTimer) return;

  const intervalMs = Number.parseInt(process.env.MONGO_KEEP_ALIVE_INTERVAL_MS ?? "", 10);

  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    console.log("[db] Keep-alive ping disabled (MONGO_KEEP_ALIVE_INTERVAL_MS not set)");
    return;
  }

  console.log(`[db] Keep-alive ping every ${intervalMs} ms`);

  keepAliveTimer = setInterval(async () => {
    try {
      await mongoose.connection.db.command({ ping: 1 });
      console.log("[db] Keep-alive ping OK");
    } catch (err) {
      console.error("[db] Keep-alive ping failed:", err.message);
    }
  }, intervalMs);

  // Do not keep the Node process alive just for the timer (local dev)
  keepAliveTimer.unref?.();
}

/** True when at least one successful connection has been made this instance. */
export function isDBConnected() {
  return mongoose.connection.readyState === 1 && connectedOnce;
}

/**
 * Ping MongoDB and return a plain status object for the health endpoint.
 * Never throws - always resolves with { ok, readyState, ... }.
 */
export async function pingDBStatus() {
  const readyState = mongoose.connection.readyState;
  const names = ["disconnected", "connected", "connecting", "disconnecting"];
  const checkedAt = new Date().toISOString();

  if (!mongoose.connection.db) {
    return {
      ok: false,
      readyState,
      readyStateName: names[readyState] ?? "unknown",
      error: "MongoDB is not connected",
      checkedAt,
    };
  }

  try {
    await mongoose.connection.db.command({ ping: 1 });
    return {
      ok: true,
      readyState,
      readyStateName: names[readyState] ?? "unknown",
      checkedAt,
    };
  } catch (err) {
    return {
      ok: false,
      readyState,
      readyStateName: names[readyState] ?? "unknown",
      error: err.message,
      checkedAt,
    };
  }
}
