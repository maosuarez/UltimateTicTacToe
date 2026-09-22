// localModel.types.ts — a saved custom AI model in the device-local library.

export interface LocalModel {
  /** Equal to `hash`: a model's identity is its content, so re-saving an unchanged model updates the same entry. */
  id: string;
  /** `IrModel.name` at save time. */
  name: string;
  /** Lowercase hex SHA-256 of `irJson`, equal to the server's `model_hash` once registered. */
  hash: string;
  /** ISO timestamp of the first local save. */
  savedAt: string;
  /**
   * The exact signed IR JSON that was hashed and uploaded. Pass it unchanged to
   * Rust (`irJson`) and to the server; never re-serialize it, or `hash` stops matching.
   */
  irJson: string;
  /** True only after the server confirmed the registration with a matching hash. */
  registeredRemotely: boolean;
}
