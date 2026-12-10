/** Expected business-rule failures. `code` maps to a translation key ("errors.<code>"). */
export class DomainError extends Error {
  constructor(public code: string, public details?: unknown) {
    super(code);
    this.name = 'DomainError';
  }
}
