/** No credentials, a refused account or a used-up limit. The basic scan answers instead. */
export class ProviderUnavailable extends Error {
  name = "ProviderUnavailable";
  constructor(message: string, readonly status?: number) { super(message); }
}
export class InvalidModelOutput extends Error { name = "InvalidModelOutput"; }
