const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { Admin, Airport, Flight, Passenger } = require('../src/models');
const { generateSeats } = require('../src/services/seats');
const { signToken } = require('../src/middleware/auth');
const mailer = require('../src/services/mailer');

const app = createApp();
const HOUR = 3600 * 1000;
let n = 0;

async function makePassenger(over = {}) {
    n += 1;
    const p = await Passenger.create({ username: `pax${n}`, hashedPassword: await bcrypt.hash('password123', 4), name: `Pax ${n}`, email: `pax${n}@example.com`, contact: '9876543210', ...over });
    return { passenger: p, token: signToken(p, 'passenger') };
}
async function makeAdmin(over = {}) {
    n += 1;
    const a = await Admin.create({ username: `admin${n}`, hashedPassword: await bcrypt.hash('password123', 4), ...over });
    return { admin: a, token: signToken(a, 'admin') };
}
async function makeAirports() {
    await Airport.create([
        { name: 'Delhi Airport', code: 'DEL', city: 'Delhi', country: 'India' },
        { name: 'Mumbai Airport', code: 'BOM', city: 'Mumbai', country: 'India' }
    ]);
}
async function makeFlight(over = {}) {
    n += 1;
    const dep = over.dep || new Date(Date.now() + 48 * HOUR);
    const arr = over.arr || new Date(dep.getTime() + 2 * HOUR);
    const seats = over.seats || 12;
    const { dep: _d, arr: _a, seats: _s, from = 'Delhi', to = 'Mumbai', ...rest } = over;
    return Flight.create({
        flightNumber: `TS${n}`,
        departure: { airportCity: from, scheduledTime: dep, actualTime: dep },
        arrival: { airportCity: to, scheduledTime: arr, actualTime: arr },
        capacity: { economySeats: seats },
        seatAvailability: { economy: generateSeats(seats) },
        price: { economy: 5000 },
        duration: 120,
        ...rest
    });
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const outbox = () => mailer.__outbox;
async function waitForMail(count = 1, ms = 2000) {
    const end = Date.now() + ms;
    while (outbox().length < count && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
    return outbox();
}
module.exports = { app, request, makePassenger, makeAdmin, makeAirports, makeFlight, auth, outbox, waitForMail, HOUR };
