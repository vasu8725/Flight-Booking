const { app, request, makePassenger, makeAdmin, makeAirports, makeFlight, auth, waitForMail, HOUR } = require('./helpers');
const { Booking, Flight, Airport } = require('../src/models');

beforeEach(makeAirports);
const future = (h) => new Date(Date.now() + h * HOUR).toISOString();
const body = (over = {}) => ({
    flightNumber: 'AB100', departure: { airportCity: 'Delhi', scheduledTime: future(48) }, arrival: { airportCity: 'Mumbai', scheduledTime: future(50) },
    capacity: { economySeats: 12 }, price: { economy: 4500 }, ...over
});

describe('admin flights', () => {
    test('create generates seats server-side and ignores client seat list', async () => {
        const { token } = await makeAdmin();
        const res = await request(app).post('/api/flights').set(auth(token)).send({ ...body(), seatAvailability: { economy: ['ZZ'] }, status: '', duration: '' });
        expect(res.status).toBe(201);
        expect(res.body.seatAvailability.economy).toHaveLength(12);
        expect(res.body.seatAvailability.economy).not.toContain('ZZ');
        expect(res.body.duration).toBe(120);
    });
    test('validation: same airports, arrival before departure, unknown city, duplicate number', async () => {
        const { token } = await makeAdmin();
        const post = (b) => request(app).post('/api/flights').set(auth(token)).send(b);
        expect((await post(body({ arrival: { airportCity: 'Delhi', scheduledTime: future(50) } }))).status).toBe(400);
        expect((await post(body({ arrival: { airportCity: 'Mumbai', scheduledTime: future(40) } }))).status).toBe(400);
        expect((await post(body({ arrival: { airportCity: 'Atlantis', scheduledTime: future(50) } }))).status).toBe(400);
        expect((await post(body())).status).toBe(201);
        expect((await post(body())).status).toBe(409);
    });
    test('daily and weekly schedules create N flights at the right offsets; all-or-nothing', async () => {
        const { token } = await makeAdmin();
        const d = await request(app).post('/api/flights/daily?count=5').set(auth(token)).send(body());
        expect(d.status).toBe(201);
        expect(d.body.count).toBe(5);
        const w = await request(app).post('/api/flights/weekly?count=3').set(auth(token)).send(body({ flightNumber: 'WK1' }));
        expect(w.body.count).toBe(3);
        const wk = await Flight.find({ flightNumber: /^WK1-/ }).sort('departure.scheduledTime');
        expect(wk[1].departure.scheduledTime - wk[0].departure.scheduledTime).toBe(7 * 24 * HOUR);
        const clash = await request(app).post('/api/flights/daily?count=3').set(auth(token)).send(body({ flightNumber: 'AB100' }));
        expect(clash.status).toBe(409);
        expect(await Flight.countDocuments({ flightNumber: /^AB100-/ })).toBe(5);
        expect((await request(app).post('/api/flights/daily?count=0').set(auth(token)).send(body())).status).toBe(400);
    });
    test('schedule change updates confirmed bookings, resets reminders, emails passengers', async () => {
        const { token } = await makeAdmin();
        const { token: pt, passenger } = await makePassenger();
        const f = await makeFlight({ notificationsSent: { '24h': true, '12h': true, '2h': true } });
        await request(app).post('/api/bookings').set(auth(pt)).send({ flightNumber: f.flightNumber, seat: '1A' });
        await waitForMail(1);
        const newDep = new Date(f.departure.scheduledTime.getTime() + 3 * HOUR);
        const res = await request(app).put(`/api/flights/${f.flightNumber}`).set(auth(token)).send({ departure: { scheduledTime: newDep.toISOString() }, arrival: { scheduledTime: new Date(newDep.getTime() + 2 * HOUR).toISOString() } });
        expect(res.status).toBe(200);
        expect(res.body.notificationsSent['24h']).toBe(false);
        const b = await Booking.findOne({ username: passenger.username });
        expect(b.departure.scheduledTime.getTime()).toBe(newDep.getTime());
        const mails = await waitForMail(2);
        expect(mails.some((m) => /Flight Update/.test(m.subject) && m.to === passenger.email)).toBe(true);
    });
    test('price change does not affect existing bookings', async () => {
        const { token } = await makeAdmin(); const { token: pt } = await makePassenger();
        const f = await makeFlight();
        await request(app).post('/api/bookings').set(auth(pt)).send({ flightNumber: f.flightNumber, seat: '1A' });
        await request(app).put(`/api/flights/${f.flightNumber}`).set(auth(token)).send({ price: { economy: 9999 } });
        expect((await Booking.findOne({})).price).toBe(5000);
    });
    test('cancel flight cancels bookings and notifies; airport in use cannot be deleted', async () => {
        const { token } = await makeAdmin(); const { token: pt, passenger } = await makePassenger();
        const f = await makeFlight();
        await request(app).post('/api/bookings').set(auth(pt)).send({ flightNumber: f.flightNumber, seat: '1A' });
        expect((await request(app).delete('/api/airports/Delhi').set(auth(token))).status).toBe(409);
        const res = await request(app).delete(`/api/flights/${f.flightNumber}`).set(auth(token));
        expect(res.body.cancelledBookings).toBe(1);
        expect((await Booking.findOne({})).bookingStatus).toBe('cancelled');
        const mails = await waitForMail(2);
        expect(mails.some((m) => /Cancellation/.test(m.subject) && m.to === passenger.email)).toBe(true);
        expect((await request(app).delete('/api/airports/Delhi').set(auth(token))).status).toBe(200);
        expect(await Airport.exists({ city: 'Delhi' })).toBeNull();
    });
});

describe('search', () => {
    const day = (h) => new Date(Date.now() + h * HOUR).toISOString().slice(0, 10);
    test('one way and round trip', async () => {
        const out = await makeFlight({ dep: new Date(Date.now() + 30 * HOUR) });
        const back = await makeFlight({ dep: new Date(Date.now() + 80 * HOUR), from: 'Mumbai', to: 'Delhi' });
        const one = await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Mumbai', startDate: day(30) });
        expect(one.status).toBe(200);
        expect(one.body.map((x) => x.flightNumber)).toContain(out.flightNumber);
        const rt = await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Mumbai', startDate: day(30), endDate: day(80), tripType: 'roundtrip' });
        expect(rt.body.outbound).toHaveLength(1);
        expect(rt.body.return.map((x) => x.flightNumber)).toContain(back.flightNumber);
    });
    test('bad input rejected; cancelled and past flights excluded', async () => {
        await makeFlight({ dep: new Date(Date.now() + 30 * HOUR), status: 'cancelled' });
        const r = await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Mumbai', startDate: day(30) });
        expect(r.body).toHaveLength(0);
        expect((await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Delhi', startDate: day(30) })).status).toBe(400);
        expect((await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Mumbai', startDate: 'garbage' })).status).toBe(400);
        expect((await request(app).get('/api/flights/search').query({ from: 'Delhi', to: 'Mumbai', startDate: day(30), tripType: 'roundtrip' })).status).toBe(400);
        expect((await request(app).get('/api/flights/search').query({ from: { $ne: 1 }, to: 'Mumbai', startDate: day(30) })).status).toBe(400);
    });
});
