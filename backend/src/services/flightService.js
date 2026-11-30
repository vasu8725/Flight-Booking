const { Airport, Booking, Flight } = require('../models');
const { HttpError } = require('../errors');
const { generateSeats } = require('./seats');
const notifications = require('./notifications');

const DAY_MS = 24 * 60 * 60 * 1000;
const dayRange = (yyyyMmDd) => {
    const start = new Date(`${yyyyMmDd}T00:00:00.000Z`);
    return { start, end: new Date(start.getTime() + DAY_MS) };
};
const minutesBetween = (a, b) => Math.round((b.getTime() - a.getTime()) / 60000);

async function assertAirportsExist(...cities) {
    for (const city of cities) {
        // eslint-disable-next-line no-await-in-loop
        if (!(await Airport.exists({ city }))) throw new HttpError(400, `Unknown airport city: ${city}`);
    }
}

function assertTimes(departure, arrival) {
    if (!(arrival.getTime() > departure.getTime())) throw new HttpError(400, 'Arrival time must be after departure time');
}

/** Seats are always generated on the server from the capacity; the client cannot supply them. */
function buildFlight(data) {
    const dep = data.departure;
    const arr = data.arrival;
    return {
        flightNumber: data.flightNumber,
        departure: { airportCity: dep.airportCity, scheduledTime: dep.scheduledTime, actualTime: dep.actualTime || dep.scheduledTime },
        arrival: { airportCity: arr.airportCity, scheduledTime: arr.scheduledTime, actualTime: arr.actualTime || arr.scheduledTime },
        capacity: { economySeats: data.capacity.economySeats },
        seatAvailability: { economy: generateSeats(data.capacity.economySeats) },
        price: { economy: data.price.economy },
        status: data.status || 'scheduled',
        duration: data.duration || minutesBetween(dep.scheduledTime, arr.scheduledTime)
    };
}

async function createFlight(data) {
    if (data.departure.airportCity === data.arrival.airportCity) throw new HttpError(400, 'Departure and arrival airports must be different');
    assertTimes(data.departure.scheduledTime, data.arrival.scheduledTime);
    await assertAirportsExist(data.departure.airportCity, data.arrival.airportCity);
    return Flight.create(buildFlight(data));
}

/** Create `count` flights repeating every `stepDays` days (1 = daily, 7 = weekly). All-or-nothing. */
async function createRecurringFlights(data, count, stepDays) {
    if (data.departure.airportCity === data.arrival.airportCity) throw new HttpError(400, 'Departure and arrival airports must be different');
    assertTimes(data.departure.scheduledTime, data.arrival.scheduledTime);
    await assertAirportsExist(data.departure.airportCity, data.arrival.airportCity);

    const docs = [];
    for (let i = 0; i < count; i += 1) {
        const offset = i * stepDays * DAY_MS;
        docs.push(
            buildFlight({
                ...data,
                flightNumber: `${data.flightNumber}-${String(i + 1).padStart(2, '0')}`,
                departure: { ...data.departure, scheduledTime: new Date(data.departure.scheduledTime.getTime() + offset), actualTime: undefined },
                arrival: { ...data.arrival, scheduledTime: new Date(data.arrival.scheduledTime.getTime() + offset), actualTime: undefined }
            })
        );
    }
    const clash = await Flight.find({ flightNumber: { $in: docs.map((d) => d.flightNumber) } }).select('flightNumber');
    if (clash.length > 0) throw new HttpError(409, `Flight numbers already exist: ${clash.map((f) => f.flightNumber).join(', ')}`);
    return Flight.insertMany(docs);
}

async function searchFlights({ from, to, startDate, endDate, tripType }, now = new Date()) {
    const [fromAirport, toAirport] = await Promise.all([Airport.findOne({ city: from }), Airport.findOne({ city: to })]);
    if (!fromAirport || !toAirport) throw new HttpError(404, 'Airport not found');
    if (fromAirport.city === toAirport.city) throw new HttpError(400, 'Departure and arrival cities must be different');

    const find = (origin, destination, day) => {
        const { start, end } = dayRange(day);
        return Flight.find({
            'departure.airportCity': origin,
            'arrival.airportCity': destination,
            status: { $ne: 'cancelled' },
            'departure.scheduledTime': { $gt: now, $gte: start, $lt: end }
        }).sort({ 'departure.scheduledTime': 1 });
    };

    if (tripType === 'roundtrip') {
        if (!endDate) throw new HttpError(400, 'endDate: a return date is required for a round trip');
        if (endDate < startDate) throw new HttpError(400, 'endDate: the return date cannot be before the departure date');
        const [outbound, back] = await Promise.all([find(fromAirport.city, toAirport.city, startDate), find(toAirport.city, fromAirport.city, endDate)]);
        return { outbound, return: back };
    }
    return find(fromAirport.city, toAirport.city, startDate);
}

async function flightsOnDay(day) {
    const { start, end } = dayRange(day);
    return Flight.find({ 'departure.scheduledTime': { $gte: start, $lt: end } }).sort({ 'departure.scheduledTime': 1 });
}

async function getFlight(flightNumber) {
    const flight = await Flight.findOne({ flightNumber });
    if (!flight) throw new HttpError(404, 'Flight not found');
    return flight;
}

async function updateFlight(flightNumber, patch) {
    const flight = await getFlight(flightNumber);
    const previous = { departure: flight.departure.scheduledTime, arrival: flight.arrival.scheduledTime };

    if (patch.departure) {
        if (patch.departure.airportCity) flight.departure.airportCity = patch.departure.airportCity;
        if (patch.departure.scheduledTime) flight.departure.scheduledTime = patch.departure.scheduledTime;
        if (patch.departure.actualTime) flight.departure.actualTime = patch.departure.actualTime;
    }
    if (patch.arrival) {
        if (patch.arrival.airportCity) flight.arrival.airportCity = patch.arrival.airportCity;
        if (patch.arrival.scheduledTime) flight.arrival.scheduledTime = patch.arrival.scheduledTime;
        if (patch.arrival.actualTime) flight.arrival.actualTime = patch.arrival.actualTime;
    }
    if (patch.price) flight.price.economy = patch.price.economy; // applies to future bookings only
    if (patch.status) flight.status = patch.status;

    if (flight.departure.airportCity === flight.arrival.airportCity) throw new HttpError(400, 'Departure and arrival airports must be different');
    assertTimes(flight.departure.scheduledTime, flight.arrival.scheduledTime);
    await assertAirportsExist(flight.departure.airportCity, flight.arrival.airportCity);

    const timesChanged =
        previous.departure.getTime() !== flight.departure.scheduledTime.getTime() ||
        previous.arrival.getTime() !== flight.arrival.scheduledTime.getTime();

    if (timesChanged) {
        flight.duration = minutesBetween(flight.departure.scheduledTime, flight.arrival.scheduledTime);
        // Reminders must fire relative to the NEW departure time
        flight.notificationsSent = { '24h': false, '12h': false, '2h': false };
    }
    await flight.save();

    if (timesChanged) {
        const filter = { flightId: flight._id, bookingStatus: 'confirmed' };
        await Booking.updateMany(filter, {
            $set: { 'departure.scheduledTime': flight.departure.scheduledTime, 'arrival.scheduledTime': flight.arrival.scheduledTime, duration: flight.duration }
        });
        const bookings = await Booking.find(filter);
        notifications.flightUpdated(flight, previous, bookings).catch((e) => console.error('Flight update emails failed:', e));
    }
    return flight;
}

/**
 * Cancel a flight: stop new bookings, cancel every confirmed booking, notify passengers,
 * then remove the flight. Booking records keep a snapshot of the flight for history.
 */
async function cancelFlight(flightNumber) {
    const flight = await Flight.findOneAndUpdate({ flightNumber }, { $set: { status: 'cancelled' } }, { new: true });
    if (!flight) throw new HttpError(404, 'Flight not found');

    const filter = { flightId: flight._id, bookingStatus: 'confirmed' };
    const bookings = await Booking.find(filter);
    await Booking.updateMany(filter, { $set: { bookingStatus: 'cancelled' } });
    await Flight.deleteOne({ _id: flight._id });

    notifications.flightCancelled(flight, bookings).catch((e) => console.error('Cancellation emails failed:', e));
    return { cancelledBookings: bookings.length };
}

module.exports = { createFlight, createRecurringFlights, searchFlights, flightsOnDay, getFlight, updateFlight, cancelFlight };
