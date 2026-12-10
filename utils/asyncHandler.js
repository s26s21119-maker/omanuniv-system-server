// Catches any error thrown inside a controller and passes it to the central error handler
export default fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
