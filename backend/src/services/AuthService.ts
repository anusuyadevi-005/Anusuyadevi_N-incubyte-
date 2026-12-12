import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '@prisma/client';
import { ConflictError, UnauthorizedError, ValidationError } from '../errors/AppError';
import { IUserRepository } from '../repositories/UserRepository';
import { JwtPayload, PublicUser, UserRole } from '../types';

export interface RegisterDto {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}

export interface LoginDto {
  email?: unknown;
  password?: unknown;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const SALT_ROUNDS = 10;

/**
 * Handles user registration, credential verification, and JWT issuance/verification.
 */
export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string = '24h'
  ) {}

  async register(input: RegisterDto): Promise<AuthResponse> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const rawEmail = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name) {
      throw new ValidationError('Name is required');
    }
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      throw new ValidationError('A valid email address is required');
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    }

    const existing = await this.userRepository.findByEmail(rawEmail);
    if (existing) {
      throw new ConflictError('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const createdUser = await this.userRepository.create({
      name,
      email: rawEmail,
      passwordHash,
      role: 'USER',
    });

    const publicUser = this.toPublicUser(createdUser);
    const token = this.signToken(publicUser);
    return { token, user: publicUser };
  }

  async login(input: LoginDto): Promise<AuthResponse> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new ValidationError('Email and password are required');
    }

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const publicUser = this.toPublicUser(user);
    const token = this.signToken(publicUser);
    return { token, user: publicUser };
  }

  async getProfile(userId: number): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User account no longer exists');
    }
    return this.toPublicUser(user);
  }

  verifyToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JwtPayload;
      if (!decoded || typeof decoded.userId !== 'number' || !decoded.email || !decoded.role) {
        throw new UnauthorizedError('Invalid authentication token');
      }
      return decoded;
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private signToken(user: PublicUser): string {
    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
      createdAt: user.createdAt,
    };
  }
}
