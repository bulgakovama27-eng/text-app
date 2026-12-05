import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { AppError } from "@/lib/errors";
import { getDb } from "./db";
import { normalizePhone } from "./phone";

/**
 * Пользователи и сессии. Пароль хранится только как scrypt-хеш с солью,
 * телефон — в нормализованном виде (+7XXXXXXXXXX).
 */

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface User {
  id: string;
  name: string;
  phone: string;
  createdAt: number;
}

interface UserRow {
  id: string;
  name: string;
  phone: string;
  password_hash: string;
  created_at: number;
}

function toUser(row: UserRow): User {
  return { id: row.id, name: row.name, phone: row.phone, createdAt: row.created_at };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `scrypt:${salt.toString("base64url")}:${hash.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltPart, hashPart] = String(stored ?? "").split(":");
  if (scheme !== "scrypt" || !saltPart || !hashPart) return false;

  const salt = Buffer.from(saltPart, "base64url");
  const expected = Buffer.from(hashPart, "base64url");
  if (expected.length === 0) return false;

  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function normalizeName(input: string): string {
  return String(input ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export function nameProblem(name: string): string | null {
  if (name.length < 2) return "Укажите имя и фамилию";
  if (name.length > 80) return "Слишком длинное имя";
  if (!/^[\p{L}][\p{L}\s'-]*$/u.test(name)) return "В имени допустимы буквы, пробел и дефис";
  if (!/\s/u.test(name)) return "Укажите имя и фамилию через пробел";
  return null;
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Пароль должен быть не короче 8 символов";
  if (password.length > 128) return "Пароль слишком длинный";
  if (!/\p{L}/u.test(password) || !/\d/u.test(password)) {
    return "Добавьте в пароль хотя бы одну букву и одну цифру";
  }
  return null;
}

export function findUserByPhone(phone: string): User | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE phone = ?")
    .get(phone) as UserRow | undefined;
  return row ? toUser(row) : null;
}

export function findUserById(id: string): User | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toUser(row) : null;
}

export interface RegisterInput {
  name: string;
  phone: string;
  password: string;
}

export async function registerUser(input: RegisterInput): Promise<User> {
  const name = normalizeName(input.name);
  const phone = normalizePhone(input.phone);

  const nameError = nameProblem(name);
  if (nameError) throw new AppError("bad_request", 400, nameError);

  if (!phone) {
    throw new AppError("bad_request", 400, "Укажите телефон в формате +7 999 123-45-67");
  }

  const passwordError = passwordProblem(input.password);
  if (passwordError) throw new AppError("bad_request", 400, passwordError);

  if (findUserByPhone(phone)) {
    throw new AppError("phone_taken", 409, "Этот номер уже зарегистрирован. Войдите в аккаунт.");
  }

  const user: User = {
    id: randomUUID(),
    name,
    phone,
    createdAt: Date.now(),
  };

  getDb()
    .prepare("INSERT INTO users (id, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(user.id, user.name, user.phone, await hashPassword(input.password), user.createdAt);

  return user;
}

export async function loginUser(phoneInput: string, password: string): Promise<User> {
  const phone = normalizePhone(phoneInput);
  const invalid = new AppError(
    "invalid_credentials",
    401,
    "Неверный номер или пароль. Проверьте данные и попробуйте снова.",
  );

  if (!phone) throw invalid;

  const row = getDb()
    .prepare("SELECT * FROM users WHERE phone = ?")
    .get(phone) as UserRow | undefined;

  if (!row) {
    // Сравниваем с пустым хешем, чтобы время ответа не выдавало наличие номера.
    await verifyPassword(password, "scrypt:AAAAAAAAAAAAAAAAAAAAAA:AAAA");
    throw invalid;
  }

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) throw invalid;

  return toUser(row);
}

export function createSession(userId: string): string {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();

  getDb()
    .prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(token, userId, now, now + SESSION_TTL_MS);

  return token;
}

export function findUserBySession(token: string | undefined | null): User | null {
  if (!token) return null;

  const row = getDb()
    .prepare(
      `SELECT users.* FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token = ? AND sessions.expires_at > ?`,
    )
    .get(token, Date.now()) as UserRow | undefined;

  return row ? toUser(row) : null;
}

export function deleteSession(token: string | undefined | null): void {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

/** Убирает просроченные сессии. Вызывается при входе, чтобы таблица не росла. */
export function cleanupSessions(now = Date.now()): void {
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
}
