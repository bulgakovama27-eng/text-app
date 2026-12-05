import { cookies } from "next/headers";
import { findUserBySession, type User } from "@/lib/auth";

export const SESSION_COOKIE = "tph_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}

export async function sessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

export async function currentUser(): Promise<User | null> {
  return findUserBySession(await sessionToken());
}

export function publicUser(user: User): { id: string; name: string } {
  return { id: user.id, name: user.name };
}
