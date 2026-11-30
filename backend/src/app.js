const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
    const app = express();
    app.set('trust proxy', 1); // behind Render's proxy: use the real client IP for rate limiting
    app.use(helmet());

    const allowed = config.corsOrigins();
    app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)) }));
    app.use(express.json({ limit: '100kb' }));

    app.get('/health', (_req, res) => {
        const connected = mongoose.connection.readyState === 1;
        res.status(connected ? 200 : 503).json({ status: connected ? 'healthy' : 'unhealthy', database: connected ? 'connected' : 'disconnected' });
    });
    app.get('/', (_req, res) => res.json({ message: 'Flight Booking API', health: '/health' }));

    // Slow down password guessing
    const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false, skip: () => config.isTest(), message: { error: 'Too many attempts. Please try again later.' } });
    app.use('/api/auth', authLimiter, require('./routes/auth'));
    app.use('/api/airports', require('./routes/airports'));
    app.use('/api/flights', require('./routes/flights'));
    app.use('/api/bookings', require('./routes/bookings'));
    app.use('/api/passengers', require('./routes/passengers'));
    app.use('/api/reviews', require('./routes/reviews'));

    app.use(notFound);
    app.use(errorHandler);
    return app;
}

module.exports = { createApp };
