const { app, request, makePassenger, makeAirports, makeFlight, auth } = require('./helpers');
const { Booking } = require('../src/models');

beforeEach(makeAirports);
async function completed(p, f) {
    return Booking.create({ flightId: f._id, username: p.passenger.username, flightNumber: f.flightNumber, departure: f.departure, arrival: f.arrival, duration: 120, seat: '1A', price: 5000, bookingStatus: 'completed' });
}
describe('reviews', () => {
    test('only completed flights, once each, average computed', async () => {
        const a = await makePassenger(); const b = await makePassenger();
        const f = await makeFlight();
        const rv = (t, rating) => request(app).post('/api/reviews').set(auth(t)).send({ flightNumber: f.flightNumber, rating, comment: 'ok' });
        expect((await rv(a.token, 5)).status).toBe(403);
        await completed(a, f); await completed(b, f);
        expect((await rv(a.token, 5)).status).toBe(201);
        expect((await rv(a.token, 1)).status).toBe(409);
        const res = await rv(b.token, 2);
        expect(res.body.ratings).toEqual({ average: 3.5, count: 2 });
        expect((await request(app).get('/api/reviews')).body.reviews).toHaveLength(2);
    });
    test('invalid rating rejected; concurrent reviews keep count right', async () => {
        const f = await makeFlight();
        const users = await Promise.all(Array.from({ length: 8 }, () => makePassenger()));
        await Promise.all(users.map((u) => completed(u, f)));
        expect((await request(app).post('/api/reviews').set(auth(users[0].token)).send({ flightNumber: f.flightNumber, rating: 9, comment: 'x' })).status).toBe(400);
        await Promise.all(users.map((u) => request(app).post('/api/reviews').set(auth(u.token)).send({ flightNumber: f.flightNumber, rating: 4, comment: 'fine' })));
        const r = (await request(app).get('/api/reviews')).body;
        expect(r.ratings).toEqual({ average: 4, count: 8 });
        expect(r.reviews).toHaveLength(8);
    });
});
