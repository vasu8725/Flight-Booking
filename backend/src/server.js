const mongoose = require('mongoose');
const config = require('./config');
const { createApp } = require('./app');
const { ensureAdminFromEnv } = require('./services/bootstrap');
const { startScheduler } = require('./services/scheduler');
const { seedDemoData, topUpDemoFlights } = require('./services/demoData');
const models = require('./models');

async function main() {
    config.jwtSecret(); // fail fast: refuse to start without a proper signing secret
    const uri = config.mongoUri();
    if (!uri) throw new Error('MONGO_URI is not set.');

    await mongoose.connect(uri);
    console.log('MongoDB connected');
    // Make sure indexes (unique constraints, the one-confirmed-booking-per-seat index) exist
    await Promise.all(Object.values(models).map((m) => m.init()));

    await ensureAdminFromEnv();
    if (config.seedDemoData()) {
        const created = await seedDemoData();
        console.log(`Demo data ready (${created} new flights).`);
    }

    if (config.schedulerEnabled()) {
        startScheduler(config.seedDemoData() ? () => topUpDemoFlights() : undefined);
        console.log('Scheduler started (reminders, status updates, review requests).');
    }

    const port = config.port();
    createApp().listen(port, () => console.log(`Server is running on port ${port}`));
}

main().catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
});
