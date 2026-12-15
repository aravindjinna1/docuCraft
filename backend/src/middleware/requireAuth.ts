import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ENV } from "../config/env";

const COOKIE_NAME = "token";

export interface AuthUser {
  userId: string;
  email?: string;
}

export type AuthedRequest = Request & { user?: AuthUser };

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === "string" && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;
  const token = cookieToken || bearerToken;

  if (!token || typeof token !== "string") {
    return res.status(401).json({ success: false, error: "Login required" });
  }

  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as { userId: string; email?: string };
    if (!payload?.userId) {
      return res.status(401).json({ success: false, error: "Invalid token" });
    }

    req.user = { userId: payload.userId, email: payload.email };
    return next();
  } catch {
    return res.status(401).json({ success: false, error: "Invalid/expired token" });
  }
}



