export function normalizeAdminId(value: unknown): string;
export function validateProjectRef(value: unknown): string;
export function validateProjectUrl(value: string, projectRef: string): string;
export function isValidInitialAdminPassword(value: unknown): boolean;
export function isServiceSecret(value: unknown): boolean;
export function parseProvisionArgs(args: readonly string[]): {
  help: boolean;
  apply: boolean;
  projectRef: string | null;
  adminId: string | null;
};
