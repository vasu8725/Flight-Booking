const mongoose = require('mongoose');
const { HttpError } = require('../errors');

const notFound = (req, _res, next) => next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
    if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
    if (err instanceof mongoose.Error.ValidationError) return res.status(400).json({ error: Object.values(err.errors)[0].message });
    if (err instanceof mongoose.Error.CastError) return res.status(400).json({ error: `Invalid ${err.path}` });
    if (err && err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || 'value';
        return res.status(409).json({ error: `A record with this ${field} already exists` });
    }
    // Never leak internal details (stack traces, database messages) to clients
    console.error('Unhandled error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
};

module.exports = { notFound, errorHandler };
