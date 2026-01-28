export class TransformError extends Error {
  status: number;
  statusDescription: string;
  constructor(message: string, status: number, statusDescription: string) {
    super(message);
    this.name = 'TransformError';
    this.status = status;
    this.statusDescription = statusDescription;
  }
}
