export class ContentError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

/** AI 工作流错误：details 透传给后台接口响应 */
export class AiJobError extends Error {
  constructor(message, status = 400, details = []) {
    super(message);
    this.name = 'AiJobError';
    this.status = status;
    this.details = details;
  }
}
