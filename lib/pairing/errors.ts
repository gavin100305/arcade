export class PairingError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function storageUnavailable() {
  return new PairingError(503, "storage_unavailable", "Pairing storage is unavailable. Try again.");
}
