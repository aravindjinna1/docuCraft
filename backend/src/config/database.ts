import mongoose from "mongoose";
import { ENV } from "./env";

// Fail fast when MongoDB is not connected instead of hanging requests for 10s
mongoose.set("bufferCommands", false);

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<void> {
  const uri = ENV.MONGODB_URI.trim();
  if (!uri) {
    console.warn(
      "[DB] MONGODB_URI not set — running with in-memory data store"
    );
    return;
  }

  mongoose.connection.on("connected", () => {
    console.log("[DB] MongoDB connected");
  });

  mongoose.connection.on("error", (err) => {
    console.error("[DB] MongoDB error:", err);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[DB] MongoDB disconnected");
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
}

export function getConnectionState(): string {
  if (!ENV.MONGODB_URI.trim()) return "in-memory";
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  return states[mongoose.connection.readyState] || "unknown";
}
