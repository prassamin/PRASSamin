import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { SESSION_COOKIE_NAME } from "@/config";
import { AUTH_PUBLIC_KEY } from "@/config/env";

export async function requireAdminSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) throw new Error("Unauthorized.");
  try {
    jwt.verify(token, AUTH_PUBLIC_KEY);
  } catch {
    throw new Error("Unauthorized.");
  }
}
