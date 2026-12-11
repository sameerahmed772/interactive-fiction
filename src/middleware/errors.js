export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// Express requires all 4 parameters (err, req, res, next) to recognize an error handler.
export function errorHandler(err, req, res, next) {
  // Invalid JSON in request body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON in request body" });
  }

  // Our own structured HTTP errors
  if (err instanceof HttpError) {
    const payload = { error: err.message };
    if (err.details !== null) {
      payload.details = err.details;
    }
    return res.status(err.status).json(payload);
  }

  // Centralized Prisma error code mapping (required for Level 16)
  if (err && typeof err.code === "string") {
    if (err.code === "P2002") {
      return res.status(409).json({
        error: "A record with this unique value already exists",
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        error: "Requested record was not found",
      });
    }
    if (err.code === "P2003") {
      return res.status(409).json({
        error: "Operation violates a database relationship constraint",
      });
    }
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({ error: "Internal server error" });
}