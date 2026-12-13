/** Error carrying an HTTP status code, safe to expose to API clients. */
export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code.
   * @param {string} message Message returned to the client.
   */
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
