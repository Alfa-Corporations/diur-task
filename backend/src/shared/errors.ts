/** Implementa la operación local denominada AppError. */
export class AppError extends Error {
  /** Inicializa la instancia y sus recursos internos. */
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}
