export function notFound(req, res) {
  res.status(404).json({ message: `No route for ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = error.status || 500;

  if (status === 500) {
    console.error(error);
  }
  const message = status === 500 ? "Something went wrong on the server." : error.message;

  res.status(status).json({ message });
}
