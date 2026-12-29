import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { AppError } from '../errors.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { parse } from '../middleware/validate.js';
import { UserModel } from '../models/User.js';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  // bcrypt silently ignores everything after 72 bytes.
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long');

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email,
  password,
});

const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required').max(200) });

// Compared against when the email is unknown, so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicUser = (u: { _id: unknown; name: string; email: string }) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
});

export function authRouter() {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again in a few minutes.' } },
  });

  router.post('/signup', limiter, async (req, res) => {
    const input = parse(signupSchema, req.body);
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const user = await UserModel.create({ name: input.name, email: input.email, passwordHash });
      res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
    } catch (err) {
      // The unique index is the source of truth; checking first would race.
      if ((err as { code?: number }).code === 11000) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw err;
    }
  });

  router.post('/login', limiter, async (req, res) => {
    const input = parse(loginSchema, req.body);
    const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
    const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
    res.json({ token: signToken(user.id), user: publicUser(user) });
  });

  router.get('/me', requireAuth, async (req, res) => {
    const user = await UserModel.findById(req.userId);
    if (!user) throw new AppError(401, 'INVALID_TOKEN', 'This account no longer exists');
    res.json({ user: publicUser(user) });
  });

  return router;
}
