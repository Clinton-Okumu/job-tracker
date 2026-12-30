import { cache } from "react";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { headers } from "next/headers";
import { initializeUserBoard } from "../init-user-board";
import connectDB from "../db";

async function createAuth() {
  const mongooseInstance = await connectDB();
  const client = mongooseInstance.connection.getClient();
  const db = client.db();

  return betterAuth({
    database: mongodbAdapter(db, {
      client,
    }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL:
      process.env.BETTER_AUTH_URL ||
      process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined),
    trustedOrigins: [
      "http://localhost:3000",
      process.env.BETTER_AUTH_URL || "",
      process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "",
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
      "https://*.vercel.app",
    ].filter(Boolean),
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 60 * 60,
      },
    },
    emailAndPassword: {
      enabled: true,
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            if (user.id) {
              try {
                await initializeUserBoard(user.id);
              } catch (err) {
                console.error(
                  "Failed to initialize user board on signup:",
                  err
                );
              }
            }
          },
        },
      },
    },
  });
}

let authPromise: ReturnType<typeof createAuth> | null = null;

/** Lazily create Better Auth so importing this module never requires a DB. */
export function getAuth() {
  if (!authPromise) {
    authPromise = createAuth().catch((error) => {
      // Don't cache a failed init (e.g. a transient DNS/DB error), or every
      // later request will keep rethrowing the same rejection.
      authPromise = null;
      throw error;
    });
  }

  return authPromise;
}

/**
 * Per-request memoized session lookup. Read request headers before
 * initializing auth/DB so build-time prerendering defers to request time
 * instead of connecting to MongoDB.
 */
export const getSession = cache(async () => {
  const requestHeaders = await headers();
  const auth = await getAuth();

  return auth.api.getSession({
    headers: requestHeaders,
  });
});
