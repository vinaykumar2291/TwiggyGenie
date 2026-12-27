import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../db';
import { AppError, normalizeStringList, safeJsonParse } from '../utils/errors';
import { CITY_COORDS } from './safety';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: string;
  isEval?: boolean;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: string;
  diet: string;
  allergens: string[];
  city: string;
  budget: number | null;
  lat: number;
  lng: number;
  address: string;
}

export function serializeUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  diet: string;
  allergens: string;
  city: string;
  budget: number | null;
  lat: number;
  lng: number;
  address: string;
}): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    diet: user.diet,
    allergens: safeJsonParse<string[]>(user.allergens, []),
    city: user.city,
    budget: user.budget,
    lat: user.lat,
    lng: user.lng,
    address: user.address,
  };
}

export function signToken(payload: AuthTokenPayload, expiresIn = config.jwtExpiresIn): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn } as SignOptions);
}

export function verifyToken(token: string): AuthTokenPayload {
  try {
    return jwt.verify(token, config.jwtSecret) as AuthTokenPayload;
  } catch {
    throw new AppError('Invalid or expired bearer token.', 401, 'UNAUTHORIZED');
  }
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number | null;
  address?: string;
}) {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const city = input.city && CITY_COORDS[input.city] ? input.city : 'Bengaluru';
  const coords = CITY_COORDS[city];
  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      name: input.name.trim(),
      passwordHash,
      diet: (input.diet || 'veg').toLowerCase(),
      allergens: JSON.stringify(normalizeStringList(input.allergens)),
      city,
      budget: input.budget ?? null,
      lat: coords.lat,
      lng: coords.lng,
      address: input.address?.trim() || coords.address,
    },
  });

  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return { token, user: serializeUser(user) };
}

export async function loginUser(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return { token, user: serializeUser(user) };
}

export async function issueEvalToken(input: {
  email?: string;
  name?: string;
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number | null;
  lat?: number;
  lng?: number;
  address?: string;
}) {
  const email = (input.email || `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@twiggy.eval`)
    .trim()
    .toLowerCase();
  const city = input.city && CITY_COORDS[input.city] ? input.city : 'Bengaluru';
  const coords = CITY_COORDS[city];

  const existing = await prisma.user.findUnique({ where: { email } });
  let user;
  if (existing) {
    user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.diet ? { diet: input.diet.toLowerCase() } : {}),
        ...(input.allergens !== undefined ? { allergens: JSON.stringify(normalizeStringList(input.allergens)) } : {}),
        ...(input.city ? { city, lat: input.lat ?? coords.lat, lng: input.lng ?? coords.lng } : {}),
        ...(input.budget !== undefined ? { budget: input.budget } : {}),
        ...(input.address ? { address: input.address } : {}),
      },
    });
  } else {
    const passwordHash = await bcrypt.hash('eval-session-no-login', 6);
    user = await prisma.user.create({
      data: {
        email,
        name: input.name || 'Eval User',
        passwordHash,
        role: 'EVAL',
        diet: (input.diet || 'nonveg').toLowerCase(),
        allergens: JSON.stringify(normalizeStringList(input.allergens)),
        city,
        budget: input.budget ?? null,
        lat: input.lat ?? coords.lat,
        lng: input.lng ?? coords.lng,
        address: input.address || coords.address,
      },
    });
  }

  const token = signToken(
    { sub: user.id, email: user.email, role: user.role, isEval: true },
    config.evalTokenExpiresIn,
  );

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: config.evalTokenExpiresIn,
    user: serializeUser(user),
  };
}

export async function updateUserProfile(
  userId: string,
  input: {
    name?: string;
    diet?: string;
    allergens?: string[];
    city?: string;
    budget?: number | null;
    address?: string;
    lat?: number;
    lng?: number;
  },
) {
  const data: Record<string, unknown> = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.diet !== undefined) data.diet = input.diet.toLowerCase();
  if (input.allergens !== undefined) data.allergens = JSON.stringify(normalizeStringList(input.allergens));
  if (input.budget !== undefined) data.budget = input.budget;
  if (input.address !== undefined) data.address = input.address.trim();
  if (input.city !== undefined) {
    data.city = input.city;
    if (CITY_COORDS[input.city] && input.lat === undefined && input.lng === undefined) {
      data.lat = CITY_COORDS[input.city].lat;
      data.lng = CITY_COORDS[input.city].lng;
    }
  }
  if (input.lat !== undefined) data.lat = input.lat;
  if (input.lng !== undefined) data.lng = input.lng;

  const updated = await prisma.user.update({
    where: { id: userId },
    data,
  });
  return serializeUser(updated);
}
