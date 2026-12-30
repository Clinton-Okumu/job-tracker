import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

const TRANSIENT_DNS_ERRORS = new Set([
  "EREFUSED",
  "ETIMEOUT",
  "ESERVFAIL",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongoose || { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

async function connectDB() {
  if (!MONGODB_URI) {
    throw new Error(
      "Please define the MONGODB_URI environment variable inside .env.local"
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 20000,
    };

    cached.promise = (async () => {
      for (let attempt = 1; ; attempt++) {
        try {
          return await mongoose.connect(MONGODB_URI, opts);
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (
            attempt >= 3 ||
            !code ||
            !TRANSIENT_DNS_ERRORS.has(code)
          ) {
            throw error;
          }
          await new Promise((resolve) => setTimeout(resolve, attempt * 250));
        }
      }
    })();
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectDB;
