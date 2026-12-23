export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, message: string, code: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function validationError(fields: Record<string, string>): ApiError {
  const first = Object.values(fields)[0] ?? '请检查填写的内容';
  return new ApiError(422, first, 'VALIDATION_ERROR', fields);
}
