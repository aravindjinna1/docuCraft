import dns from "dns";
dns.setDefaultResultOrder("ipv4first");

import path from "path";
import fs from "fs";
import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import next from "next";
import { ENV } from "./config/env";
import { connectDatabase, getConnectionState } from "./config/database";
import generateRouter from "./routes/generate";
import historyRouter from "./routes/history";
import documentsRouter from "./routes/documents";
import downloadRouter from "./routes/download";
import preferencesRouter from "./routes/preferences";
import authRouter from "./routes/auth";
import aiChatRouter from "./ai-chat/routes/aiChat";

const app = express();
app.set("trust proxy", 1);

// ─── Security & middleware ─────────────────────────────────────────
app.use(
  helmet({
    frameguard: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
  })
);

app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use("/api", morgan(ENV.NODE_ENV === "production" ? "combined" : "tiny"));
app.use("/api", cookieParser());
app.use("/api", express.json({ limit: "2mb" }));
app.use("/api", express.urlencoded({ extended: true, limit: "2mb" }));

// ─── Health check ──────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "docucraft-api",
    db: getConnectionState(),
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  });
});

// ─── API routes ────────────────────────────────────────────────────
app.use("/api/auth", authRouter);
app.use("/api/generate", generateRouter);
app.use("/api/history", historyRouter);
app.use("/api/documents", documentsRouter);
app.use("/api/download", downloadRouter);
app.use("/api/preferences", preferencesRouter);
app.use("/api/ai-chat", aiChatRouter);

// ─── API 404 handler ───────────────────────────────────────────────
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ─── Global error handler ──────────────────────────────────────────
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("[Server Error]", err);
    res.status(500).json({
      success: false,
      error:
        ENV.NODE_ENV === "production"
          ? "Internal server error"
          : err.message,
    });
  }
);

function resolveFrontendDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "frontend"),
    path.resolve(process.cwd(), "..", "frontend"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "package.json"))) {
      return dir;
    }
  }
  return null;
}

// ─── Boot unified Express + Next.js server (or API-only fallback) ──
async function boot() {
  const dev = ENV.NODE_ENV !== "production";
  const frontendDir = resolveFrontendDir();
  const hasFrontendBuild =
    !!frontendDir && (dev || fs.existsSync(path.join(frontendDir, ".next")));

  const httpServer = http.createServer(app);

  if (frontendDir && hasFrontendBuild) {
    const nextApp = next({
      dev,
      dir: frontendDir,
      httpServer,
      hostname: "0.0.0.0",
      port: ENV.PORT,
    });
    const nextHandler = nextApp.getRequestHandler();

    await nextApp.prepare();

    if (
      typeof (
        nextApp as unknown as {
          setupWebSocketHandler?: (s: http.Server) => void;
        }
      ).setupWebSocketHandler === "function"
    ) {
      (
        nextApp as unknown as {
          setupWebSocketHandler: (s: http.Server) => void;
        }
      ).setupWebSocketHandler(httpServer);
    }

    app.all("*", (req, res) => {
      return nextHandler(req, res);
    });
  } else {
    console.log(
      "[Boot] Frontend build not found — starting Express API-only server"
    );
    app.get("/", (_req, res) => {
      res.json({
        status: "ok",
        service: "docucraft-api",
        mode: "api-only",
      });
    });
  }

  httpServer.listen(ENV.PORT, "0.0.0.0", () => {
    console.log(`DocuForge listening at http://0.0.0.0:${ENV.PORT}`);
  });

  connectDatabase().catch((err) => {
    console.warn("[Boot] MongoDB unavailable — using in-memory store:", err);
  });
}

boot().catch((err) => {
  console.error("[Boot] Fatal startup error:", err);
  process.exit(1);
});

export default app;
