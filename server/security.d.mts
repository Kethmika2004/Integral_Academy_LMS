import type { TOTP } from "otpauth";
export function random(): string;
export function digest(value: string): string;
export function passwordHash(password: string, salt?: string): Promise<string>;
export function matches(password: string, encoded: string): Promise<boolean>;
export function newSecret(): string;
export function authenticator(secret: string, label: string): TOTP;
