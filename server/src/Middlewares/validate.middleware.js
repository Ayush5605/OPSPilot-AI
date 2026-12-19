// Usage: validate({ body: zodSchema, query: zodSchema, params: zodSchema })
// Parsed values go to req.validated (Express 5 makes req.query read-only).
export const validate = (schemas) => (req, res, next) => {
  req.rawBody = req.body; // original payload, stored on alerts for debugging
  req.validated = {};
  for (const key of ["body", "query", "params"]) {
    if (schemas[key]) req.validated[key] = schemas[key].parse(req[key]);
  }
  if (req.validated.body) req.body = req.validated.body;
  next();
};