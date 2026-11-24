const AppError = require("../utils/appError");

function normalize(err) {
  if (err instanceof AppError) return err;
  if (err.code === 11000) return new AppError("A record with that unique value already exists.", 409);
  if (err.name === "VersionError") return new AppError("Tour changed. Reload it and retry.", 409);
  if (err.name === "DocumentNotFoundError") return new AppError("Record not found.", 404);
  if (["CastError", "ValidationError", "StrictModeError"].includes(err.name)) {
    return new AppError("Invalid record data.", 400);
  }
  if (["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(err.name)) {
    return new AppError("Session expired or invalid.", 401);
  }
  if (err.type === "entity.parse.failed") return new AppError("Invalid JSON body.", 400);
  if (err.type === "entity.too.large") return new AppError("Request body is too large.", 413);
  return new AppError("Internal server error.", 500);
}

module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const error = normalize(err);
  const body = { status: error.status, message: error.message };
  if (process.env.NODE_ENV === "development") body.stack = err.stack;
  res.status(error.statusCode).json(body);
};
