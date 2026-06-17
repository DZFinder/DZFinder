import express from "express";
import crypto from "crypto";
import { createJwt, getAuthConfig } from "../middleware/auth";

const router = express.Router();

const refreshTokens = new Map<string, { subject: string; expiresAt: number }>();

const REFRESH_TOKEN_EXPIRY_SEC = 7 * 24 * 3600;
const ACCESS_TOKEN_EXPIRY_SEC = 3600;

function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

function cleanExpiredRefreshTokens(): void {
  const now = Math.floor(Date.now() / 1000);
  for (const [token, data] of refreshTokens) {
    if (data.expiresAt < now) refreshTokens.delete(token);
  }
}

router.post("/login", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }

  const config = getAuthConfig();
  if (!config.jwtSecret) {
    return res.status(500).json({ error: "Authentication not configured" });
  }

  const validUser = process.env.AUTH_USERNAME;
  const validPass = process.env.AUTH_PASSWORD;

  if (!validUser || !validPass) {
    return res.status(500).json({ error: "Login not configured on server" });
  }

  if (username !== validUser || password !== validPass) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const accessToken = createJwt(username, config.jwtSecret, { expiresInSec: ACCESS_TOKEN_EXPIRY_SEC, type: "access" });
  const refreshToken = generateRefreshToken();

  refreshTokens.set(refreshToken, {
    subject: username,
    expiresAt: Math.floor(Date.now() / 1000) + REFRESH_TOKEN_EXPIRY_SEC,
  });

  cleanExpiredRefreshTokens();

  return res.json({
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_EXPIRY_SEC,
  });
});

router.post("/refresh", (req, res) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    return res.status(400).json({ error: "refresh_token is required" });
  }

  const config = getAuthConfig();
  if (!config.jwtSecret) {
    return res.status(500).json({ error: "Authentication not configured" });
  }

  const stored = refreshTokens.get(refresh_token);
  if (!stored) {
    return res.status(401).json({ error: "Invalid refresh token" });
  }

  if (stored.expiresAt < Math.floor(Date.now() / 1000)) {
    refreshTokens.delete(refresh_token);
    return res.status(401).json({ error: "Refresh token expired" });
  }

  refreshTokens.delete(refresh_token);

  const accessToken = createJwt(stored.subject, config.jwtSecret, { expiresInSec: ACCESS_TOKEN_EXPIRY_SEC, type: "access" });
  const newRefreshToken = generateRefreshToken();

  refreshTokens.set(newRefreshToken, {
    subject: stored.subject,
    expiresAt: Math.floor(Date.now() / 1000) + REFRESH_TOKEN_EXPIRY_SEC,
  });

  return res.json({
    access_token: accessToken,
    refresh_token: newRefreshToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_EXPIRY_SEC,
  });
});

export default router;
