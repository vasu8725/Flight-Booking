const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Capture emails instead of sending them
jest.mock('../../src/services/mailer', () => {
    const outbox = [];
    return { sendMail: jest.fn(async (m) => { outbox.push(m); return true; }), __outbox: outbox };
});

let mongod;
beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const models = require('../../src/models');
    await Promise.all(Object.values(models).map((m) => m.init()));
});
afterEach(async () => {
    const { Admin, Airline, Airport, Booking, Flight, Passenger } = require('../../src/models');
    await Promise.all([Admin, Airline, Airport, Booking, Flight, Passenger].map((m) => m.deleteMany({})));
    require('../../src/services/mailer').__outbox.length = 0;
});
afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
});
