// Usage: npm run seed   (loads sample airports and 14 days of flights into MONGO_URI)
const mongoose = require('mongoose');
const config = require('../src/config');
const { seedDemoData } = require('../src/services/demoData');

(async () => {
    if (!config.mongoUri()) throw new Error('MONGO_URI is not set.');
    await mongoose.connect(config.mongoUri());
    const created = await seedDemoData();
    console.log(`Done. ${created} new flights created.`);
    await mongoose.disconnect();
})().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
