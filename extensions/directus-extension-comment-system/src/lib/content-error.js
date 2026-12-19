export class ContentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
