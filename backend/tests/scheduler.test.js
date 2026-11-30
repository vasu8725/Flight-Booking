const { makePassenger, makeAirports, makeFlight, waitForMail, outbox, HOUR } = require('./helpers');
const { Booking, Flight } = require('../src/models');
const sched = require('../src/services/scheduler');

beforeEach(makeAirports);
const book = async (p, f, seat = '1A') => Booking.create({ flightId: f._id, username: p.passenger.username, flightNumber: f.flightNumber, departure: f.departure, arrival: f.arrival, duration: 120, seat, price: 5000 });

test('reminderInterval boundaries', () => {
    expect(sched.reminderInterval(30)).toBeNull();
    expect(sched.reminderInterval(23)).toBe('24h');
    expect(sched.reminderInterval(11)).toBe('12h');
    expect(sched.reminderInterval(1.5)).toBe('2h');
    expect(sched.reminderInterval(-1)).toBeNull();
});
test('reminders are sent exactly once, even when run concurrently', async () => {
    const p = await makePassenger();
    const f = await makeFlight({ dep: new Date(Date.now() + 20 * HOUR) });
    await book(p, f);
    await Promise.all([sched.runScheduledJobs(), sched.runScheduledJobs(), sched.runScheduledJobs()]);
    await sched.runScheduledJobs();
    const reminders = (await waitForMail(1)).filter((m) => /Reminder - 24h/.test(m.subject));
    expect(reminders).toHaveLength(1);
    expect(reminders[0].to).toBe(p.passenger.email);
});
test('2h reminder subject is exact and cancelled bookings are not emailed', async () => {
    const p = await makePassenger(); const q = await makePassenger();
    const f = await makeFlight({ dep: new Date(Date.now() + 1 * HOUR) });
    await book(p, f);
    await Booking.updateOne({ _id: (await book(q, f, '1B'))._id }, { bookingStatus: 'cancelled' });
    await sched.runScheduledJobs();
    const mails = await waitForMail(1);
    expect(mails.map((m) => m.subject)).toEqual(['Flight Reminder - 2h Notice']);
    expect(mails[0].to).toBe(p.passenger.email);
});
test('departed status, completion + review request, and stale flight cleanup', async () => {
    const p = await makePassenger();
    const inAir = await makeFlight({ dep: new Date(Date.now() - HOUR), arr: new Date(Date.now() + HOUR) });
    await sched.runScheduledJobs();
    expect((await Flight.findById(inAir._id)).status).toMatch(/^departed/);

    const landed = await makeFlight({ dep: new Date(Date.now() - 4 * HOUR), arr: new Date(Date.now() - 2 * HOUR) });
    const b = await book(p, landed);
    await sched.runScheduledJobs();
    await sched.runScheduledJobs();
    expect((await Booking.findById(b._id)).bookingStatus).toBe('completed');
    expect((await Flight.findById(landed._id)).status).toMatch(/^reached/);
    expect(outbox().filter((m) => /How was your flight/.test(m.subject))).toHaveLength(1);

    const old = await makeFlight({ dep: new Date(Date.now() - 60 * HOUR), arr: new Date(Date.now() - 58 * HOUR), reviewNotification: true });
    await sched.runScheduledJobs();
    expect(await Flight.exists({ _id: old._id })).toBeNull();
    expect(await Booking.findById(b._id)).not.toBeNull();
});
