// Custom error that carries an HTTP status code so the error handler can send it as JSON
export default class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}
