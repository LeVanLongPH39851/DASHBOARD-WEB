function errorHandler(err, req, res, next) {
  console.error("[Gateway Error]", err);

  if (res.headersSent) {
    return next(err);
  }

  if (err.message && err.message.includes("CORS")) {
    return res.status(403).json({
      status: 403,
      message: err.message,
    });
  }

  const statusCode = err.status || err.statusCode || 500;
  return res.status(statusCode).json({
    status: statusCode,
    message: err.message || "Internal Gateway Error",
  });
}

module.exports = errorHandler;
