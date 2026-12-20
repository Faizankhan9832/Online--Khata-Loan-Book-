/**
 * Validate req.body (or req.query) against a zod schema.
 * On success the parsed value replaces the original; on failure respond 400.
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({ error: 'Validation failed', details });
    }
    // req.query is a getter in Express 5, so store parsed values separately
    req.valid = { ...(req.valid || {}), [source]: result.data };
    next();
  };
}

module.exports = { validate };
