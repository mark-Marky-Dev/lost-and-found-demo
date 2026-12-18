class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function apiNotFound(req, res) {
  res.status(404).json({ error: { message: 'That endpoint does not exist.' } });
}

function errorHandler(err, req, res, _next) {
  if (res.headersSent) return;
  if (err instanceof AppError) {
    const error = { message: err.message };
    if (err.code) error.code = err.code;
    res.status(err.status).json({ error });
    return;
  }
  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'That image is too large — please pick one under 5 MB.'
        : 'Could not upload that image.';
    res.status(400).json({ error: { message } });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: { message: 'Request body is too large.' } });
    return;
  }
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: { message: 'Invalid JSON body.' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { message: 'Something went wrong. Please try again.' } });
}

module.exports = { AppError, asyncHandler, apiNotFound, errorHandler };
