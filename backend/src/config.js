require('dotenv').config();

const PLACEHOLDER_PREFIX = 'dev-only';

const list = (value, fallback) =>
    value ? value.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean) : fallback;

// Read from process.env at call time so tests can change the environment.
module.exports = {
    isTest: () => process.env.NODE_ENV === 'test',
    isProduction: () => process.env.NODE_ENV === 'production',
    port: () => Number(process.env.PORT) || 5000,
    mongoUri: () => process.env.MONGO_URI,

    /**
     * Secret used to sign JWTs. There is deliberately no fallback value: a secret that is
     * public in the source code would let anyone forge tokens (including admin tokens).
     */
    jwtSecret: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) {
            throw new Error('JWT_SECRET must be set to a random string of at least 32 characters.');
        }
        if (process.env.NODE_ENV === 'production' && secret.startsWith(PLACEHOLDER_PREFIX)) {
            throw new Error('JWT_SECRET is still the example value. Generate a real secret before deploying.');
        }
        return secret;
    },
    jwtExpiresIn: () => process.env.JWT_EXPIRES_IN || '7d',

    corsOrigins: () => list(process.env.CORS_ORIGINS, ['http://localhost:3000']),

    /**
     * Email settings. Render's free web services block outbound SMTP (ports 25/465/587), so in
     * production set BREVO_API_KEY (HTTPS API on port 443). SMTP_* is for local development
     * and for hosts that allow SMTP.
     */
    mail: () => ({
        brevoApiKey: process.env.BREVO_API_KEY,
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        fromName: process.env.MAIL_FROM_NAME || 'Flight Booking'
    }),

    adminBootstrap: () => ({
        username: process.env.ADMIN_USERNAME,
        password: process.env.ADMIN_PASSWORD
    }),

    schedulerEnabled: () => process.env.DISABLE_SCHEDULER !== 'true',
    seedDemoData: () => process.env.SEED_DEMO_DATA === 'true',
    flightRetentionHours: () => Number(process.env.FLIGHT_RETENTION_HOURS) || 24,
    airlineCode: () => process.env.AIRLINE_CODE || 'newairline'
};
