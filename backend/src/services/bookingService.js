const { Booking, Flight, Passenger } = require('../models');
const { HttpError } = require('../errors');
const notifications = require('./notifications');

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Book a seat.
 *
 * Double-booking is prevented by reserving the seat with ONE atomic conditional update:
 * the flight document is only modified if the seat is still in `seatAvailability`, and the
 * same operation removes it. Two simultaneous requests for the same seat can therefore never
 * both succeed. The price always comes from the flight record, never from the client.
 */
async function createBooking({ username, flightNumber, seat }, now = new Date()) {
    const passenger = await Passenger.findOne({ username });
    if (!passenger) throw new HttpError(401, 'Passenger account not found');

    const flight = await Flight.findOneAndUpdate(
        { flightNumber, status: { $ne: 'cancelled' }, 'departure.scheduledTime': { $gt: now }, 'seatAvailability.economy': seat },
        { $pull: { 'seatAvailability.economy': seat } },
        { new: true }
    );

    if (!flight) {
        // Work out why, so the client gets a useful message
        const existing = await Flight.findOne({ flightNumber });
        if (!existing || existing.status === 'cancelled') throw new HttpError(404, 'Flight not found');
        if (existing.departure.scheduledTime <= now) throw new HttpError(400, 'Sorry, this flight has already departed and cannot be booked');
        throw new HttpError(409, 'Seat not available');
    }

    try {
        const booking = await Booking.create({
            flightId: flight._id,
            username,
            flightNumber: flight.flightNumber,
            departure: flight.departure.toObject(),
            arrival: flight.arrival.toObject(),
            duration: flight.duration,
            seat,
            seatClass: 'economy',
            price: flight.price.economy
        });
        notifications.bookingConfirmed(passenger, booking).catch((e) => console.error('Booking email failed:', e));
        return booking;
    } catch (err) {
        // Compensate: give the seat back so it is not lost if the booking could not be saved
        await Flight.updateOne({ _id: flight._id }, { $addToSet: { 'seatAvailability.economy': seat } });
        throw err;
    }
}

async function getOwnedBooking(id, actor) {
    const booking = await Booking.findById(id);
    // Same response for "missing" and "someone else's" so booking ids cannot be probed
    if (!booking || (actor.role !== 'admin' && booking.username !== actor.username)) throw new HttpError(404, 'Booking not found');
    return booking;
}

async function cancelBooking(id, actor, now = new Date()) {
    const booking = await getOwnedBooking(id, actor);
    if (booking.departure.scheduledTime <= now) throw new HttpError(400, 'This flight has already departed, so the booking cannot be cancelled');
    // Only one request can flip confirmed -> cancelled, so the seat is released exactly once
    const cancelled = await Booking.findOneAndUpdate({ _id: booking._id, bookingStatus: 'confirmed' }, { $set: { bookingStatus: 'cancelled' } }, { new: true });
    if (!cancelled) throw new HttpError(409, 'This booking is already cancelled or completed');
    await Flight.updateOne({ _id: booking.flightId }, { $addToSet: { 'seatAvailability.economy': booking.seat } });
    return cancelled;
}

async function checkIn(id, actor, now = new Date()) {
    const booking = await getOwnedBooking(id, actor);
    if (booking.bookingStatus === 'cancelled') throw new HttpError(400, 'Booking is cancelled');
    if (booking.bookingStatus === 'completed' || booking.departure.scheduledTime <= now) throw new HttpError(400, 'Sorry, this flight has already departed');
    if (booking.checkinStatus === 'checked-in') throw new HttpError(400, 'Already checked in');
    if (booking.departure.scheduledTime.getTime() - now.getTime() > DAY_MS) throw new HttpError(400, 'You can check in only within 24 hours of the scheduled departure');
    const updated = await Booking.findOneAndUpdate(
        { _id: booking._id, bookingStatus: 'confirmed', checkinStatus: 'not-checked-in' },
        { $set: { checkinStatus: 'checked-in' } },
        { new: true }
    );
    if (!updated) throw new HttpError(409, 'Check-in could not be completed');
    return updated;
}

/** All bookings of a passenger, grouped the way the Trips page shows them. */
async function bookingsForPassenger(username) {
    const bookings = await Booking.find({ username }).sort({ 'departure.scheduledTime': 1 });
    return {
        current: bookings.filter((b) => b.bookingStatus === 'confirmed'),
        completed: bookings.filter((b) => b.bookingStatus === 'completed'),
        cancelled: bookings.filter((b) => b.bookingStatus === 'cancelled')
    };
}

module.exports = { createBooking, cancelBooking, checkIn, getOwnedBooking, bookingsForPassenger };
