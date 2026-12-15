import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import { ENV } from "../config/env";
import { User } from "../models/User";
import { v4 as uuidv4 } from "uuid";

const router = Router();

function signToken(userId: string, email?: string) {
  return jwt.sign({ userId, email }, ENV.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function setAuthCookie(req: Request, res: Response, token: string) {
  const isHttps =
    ENV.NODE_ENV === "production" ||
    req.secure ||
    req.headers["x-forwarded-proto"] === "https";
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post(
  "/register",
  [
    body("username").isString().trim().notEmpty().isLength({ max: 50 }),
    body("email").isEmail().normalizeEmail(),
    body("password").isString().isLength({ min: 8, max: 100 }),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: "Invalid input", details: errors.array() });
    }

    const { username, email, password } = req.body as {
      username: string;
      email: string;
      password: string;
    };

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ success: false, error: "Email already registered" });
      }

      const user = await User.create({
        userId: uuidv4(),
        displayName: username,
        email,
        passwordHash,
      } as any);

      const token = signToken(user.userId, user.email);
      setAuthCookie(req, res, token);

      return res.json({ success: true, token, user: { userId: user.userId, displayName: user.displayName, email: user.email } });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed";
      return res.status(500).json({ success: false, error: message });
    }
  }
);

router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isString().isLength({ min: 1, max: 200 }),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: "Invalid input", details: errors.array() });
    }

    const { email, password } = req.body as { email: string; password: string };

    try {
      const user = await User.findOne({ email } as any);
      if (!user) {
        return res.status(401).json({ success: false, error: "Invalid credentials" });
      }

      const ok = await bcrypt.compare(password, (user as any).passwordHash as string);
      if (!ok) {
        return res.status(401).json({ success: false, error: "Invalid credentials" });
      }

      const token = signToken(user.userId, (user as any).email);
      setAuthCookie(req, res, token);

      return res.json({ success: true, token, user: { userId: user.userId, displayName: user.displayName, email: (user as any).email } });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      return res.status(500).json({ success: false, error: message });
    }
  }
);

router.post("/logout", (req: Request, res: Response) => {
  const isHttps =
    ENV.NODE_ENV === "production" ||
    req.secure ||
    req.headers["x-forwarded-proto"] === "https";
  res.clearCookie("token", {
    path: "/",
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
  });
  return res.json({ success: true, message: "Logged out" });
});

router.get("/me", (req: Request, res: Response) => {
  const cookieToken = (req as any).cookies?.token as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === "string" && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;
  const token = cookieToken || bearerToken;

  if (!token) return res.status(401).json({ success: false, error: "Not logged in" });

  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as { userId: string; email?: string };
    return res.json({ success: true, user: { userId: payload.userId, email: payload.email } });
  } catch {
    return res.status(401).json({ success: false, error: "Invalid token" });
  }
});

export default router;
