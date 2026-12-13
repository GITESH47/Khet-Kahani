export function normalizeAdminId(value: unknown): string;
export function validateProjectRef(value: unknown): string;
export function validateProjectUrl(value: string, projectRef: string): string;
export function isValidInitialAdminPassword(value: unknown): boolean;
export function isServiceSecret(value: unknown): boolean;
export function formatProvisioningFailure(stage: unknown, error: unknown): string;
export function askVisible(question: string, options?: { input?: NodeJS.ReadableStream; output?: NodeJS.WritableStream }): Promise<string>;
export function askHidden(question: string, options?: {
  input?: NodeJS.ReadableStream & { isTTY?: boolean; setRawMode?: (mode: boolean) => unknown };
  output?: NodeJS.WritableStream;
}): Promise<string>;
export function requestHostedAdminProvisioning(client: {
  rpc: (name: string, args: { requested_email: string }) => Promise<{ data: unknown; error: { code?: string } | null }>;
}, adminId: string): Promise<'missing' | 'ready'>;
export function parseProvisionArgs(args: readonly string[]): {
  help: boolean;
  apply: boolean;
  projectRef: string | null;
  adminId: string | null;
};
