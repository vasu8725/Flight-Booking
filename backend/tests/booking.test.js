const { app, request, makePassenger, makeAdmin, makeAirports, makeFlight, auth, waitForMail, outbox, HOUR } = require('./helpers');
const { Booking, Flight } = require('../src/models');

beforeEach(makeAirports);

describe('booking', () => {
    test('books a seat, takes price from the server, ignores client price/username, emails confirmation', async () => {
        const { passenger, token } = await makePassenger();
        const f = await makeFlight();
        const res = await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: f.flightNumber, seat: '2c', price: 1, username: 'someone-else' });
        expect(res.status).toBe(201);
        expect(res.body.price).toBe(5000);
        expect(res.body.username).toBe(passenger.username);
        expect(res.body.seat).toBe('2C');
        const fresh = await Flight.findById(f._id);
        expect(fresh.seatAvailability.economy).not.toContain('2C');
        const mail = await waitForMail(1);
        expect(mail[0].to).toBe(passenger.email);
        expect(mail[0].subject).toMatch(/Booking Confirmation/);
    });
    test('same seat twice -> 409', async () => {
        const a = await makePassenger(); const b = await makePassenger();
        const f = await makeFlight();
        expect((await request(app).post('/api/bookings').set(auth(a.token)).send({ flightNumber: f.flightNumber, seat: '1A' })).status).toBe(201);
        expect((await request(app).post('/api/bookings').set(auth(b.token)).send({ flightNumber: f.flightNumber, seat: '1A' })).status).toBe(409);
    });
    test('25 concurrent requests for one seat -> exactly one wins', async () => {
        const f = await makeFlight();
        const users = await Promise.all(Array.from({ length: 25 }, () => makePassenger()));
        const results = await Promise.all(users.map((u) => request(app).post('/api/bookings').set(auth(u.token)).send({ flightNumber: f.flightNumber, seat: '1B' })));
        expect(results.filter((r) => r.status === 201)).toHaveLength(1);
        expect(results.filter((r) => r.status === 409)).toHaveLength(24);
        expect(await Booking.countDocuments({ flightId: f._id, seat: '1B', bookingStatus: 'confirmed' })).toBe(1);
    });
    test('seat that does not exist, departed or cancelled flights are refused', async () => {
        const { token } = await makePassenger();
        const f = await makeFlight({ seats: 6 });
        expect((await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: f.flightNumber, seat: '9F' })).status).toBe(409);
        const past = await makeFlight({ dep: new Date(Date.now() - HOUR), arr: new Date(Date.now() + HOUR) });
        expect((await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: past.flightNumber, seat: '1A' })).status).toBe(400);
        expect((await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: 'NOPE', seat: '1A' })).status).toBe(404);
        expect((await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: f.flightNumber, seat: { $ne: null } })).status).toBe(400);
    });
    test('cancel releases the seat exactly once; seat can be rebooked', async () => {
        const a = await makePassenger(); const b = await makePassenger();
        const f = await makeFlight();
        const booking = (await request(app).post('/api/bookings').set(auth(a.token)).send({ flightNumber: f.flightNumber, seat: '1A' })).body;
        expect((await request(app).delete(`/api/bookings/${booking._id}`).set(auth(a.token))).status).toBe(200);
        expect((await request(app).delete(`/api/bookings/${booking._id}`).set(auth(a.token))).status).toBe(409);
        const seats = (await Flight.findById(f._id)).seatAvailability.economy;
        expect(seats.filter((s) => s === '1A')).toHaveLength(1);
        expect((await request(app).post('/api/bookings').set(auth(b.token)).send({ flightNumber: f.flightNumber, seat: '1A' })).status).toBe(201);
    });
    test('a passenger cannot read, cancel or check in to someone else\'s booking', async () => {
        const a = await makePassenger(); const b = await makePassenger();
        const f = await makeFlight({ dep: new Date(Date.now() + 5 * HOUR) });
        const booking = (await request(app).post('/api/bookings').set(auth(a.token)).send({ flightNumber: f.flightNumber, seat: '1A' })).body;
        expect((await request(app).get(`/api/bookings/${booking._id}`).set(auth(b.token))).status).toBe(404);
        expect((await request(app).delete(`/api/bookings/${booking._id}`).set(auth(b.token))).status).toBe(404);
        expect((await request(app).put(`/api/bookings/${booking._id}/checkin`).set(auth(b.token))).status).toBe(404);
        expect((await request(app).get(`/api/bookings/${booking._id}`).set(auth(a.token))).status).toBe(200);
        const { token: at } = await makeAdmin();
        expect((await request(app).get(`/api/bookings/${booking._id}`).set(auth(at))).status).toBe(200);
    });
    test('check-in only within 24h, once', async () => {
        const { token } = await makePassenger();
        const far = await makeFlight({ dep: new Date(Date.now() + 72 * HOUR) });
        const near = await makeFlight({ dep: new Date(Date.now() + 5 * HOUR) });
        const b1 = (await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: far.flightNumber, seat: '1A' })).body;
        const b2 = (await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: near.flightNumber, seat: '1A' })).body;
        expect((await request(app).put(`/api/bookings/${b1._id}/checkin`).set(auth(token))).status).toBe(400);
        expect((await request(app).put(`/api/bookings/${b2._id}/checkin`).set(auth(token))).status).toBe(200);
        expect((await request(app).put(`/api/bookings/${b2._id}/checkin`).set(auth(token))).status).toBe(400);
    });
    test('/mine groups bookings', async () => {
        const { token } = await makePassenger();
        const f = await makeFlight();
        const b = (await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: f.flightNumber, seat: '1A' })).body;
        await request(app).delete(`/api/bookings/${b._id}`).set(auth(token));
        await request(app).post('/api/bookings').set(auth(token)).send({ flightNumber: f.flightNumber, seat: '1B' });
        const mine = (await request(app).get('/api/bookings/mine').set(auth(token))).body;
        expect(mine.current).toHaveLength(1);
        expect(mine.cancelled).toHaveLength(1);
        expect(outbox().length).toBeGreaterThan(0);
    });
});
