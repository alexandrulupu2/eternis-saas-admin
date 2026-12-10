import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
export declare const ROLES_KEY = "roles";
export declare const Roles: (...roles: string[]) => import("@nestjs/common", { with: { "resolution-mode": "import" } }).CustomDecorator<string>;
export interface AuthPayload {
    userId: number;
    role: string;
    email: string;
    exp: number;
}
export declare function signAuthToken(payload: Omit<AuthPayload, 'exp'>): string;
export declare function verifyAuthToken(token: string): AuthPayload | null;
export declare class AuthGuard implements CanActivate {
    private readonly reflector;
    constructor(reflector: Reflector);
    canActivate(context: ExecutionContext): boolean;
}
