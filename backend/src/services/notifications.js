const { Passenger } = require('../models');
const { sendMail } = require('./mailer');

const fmt = (d) => new Date(d).toUTCString();

/** Resolve the current e-mail address and name of each booking's passenger. */
async function recipientsFor(bookings) {
    const usernames = [...new Set(bookings.map((b) => b.username))];
    if (usernames.length === 0) return [];
    const passengers = await Passenger.find({ username: { $in: usernames } });
    const byUsername = new Map(passengers.map((p) => [p.username, p]));
    return bookings
        .map((booking) => ({ booking, passenger: byUsername.get(booking.username) }))
        .filter((r) => r.passenger);
}

async function sendAll(messages) {
    for (const message of messages) {
        // Sequential on purpose: friendly to provider rate limits
        // eslint-disable-next-line no-await-in-loop
        await sendMail(message);
    }
}

async function bookingConfirmed(passenger, booking) {
    return sendMail({
        to: passenger.email,
        subject: `Booking Confirmation - ${booking.flightNumber}`,
        text: `Dear ${passenger.name},

Your booking for flight ${booking.flightNumber} has been confirmed.

- Route: ${booking.departure.airportCity} to ${booking.arrival.airportCity}
- Departure: ${fmt(booking.departure.scheduledTime)}
- Seat: ${booking.seat} (${booking.seatClass})
- Price: ${booking.price}
- Booking Id: ${booking._id}

You can find the details of your booking in the Trips section of our website.

Thank you for choosing our airline!
The Airline Team`
    });
}

async function reminder(flight, interval, bookings) {
    const recipients = await recipientsFor(bookings);
    return sendAll(
        recipients.map(({ booking, passenger }) => ({
            to: passenger.email,
            subject: `Flight Reminder - ${interval} Notice`,
            text: `Dear ${passenger.name},

Reminder: your flight ${flight.flightNumber} departs from ${flight.departure.airportCity} in about ${interval}.
Departure: ${fmt(flight.departure.scheduledTime)}
Your Booking Id is ${booking._id}. Use it to check in on our website if you have not already done so.

Thank you,
The Airline Team`
        }))
    );
}

async function flightUpdated(flight, previous, bookings) {
    const recipients = await recipientsFor(bookings);
    return sendAll(
        recipients.map(({ passenger }) => ({
            to: passenger.email,
            subject: `Flight Update - ${flight.flightNumber}`,
            text: `Dear ${passenger.name},

The schedule of your flight ${flight.flightNumber} has changed.

Previous departure: ${fmt(previous.departure)}
New departure:      ${fmt(flight.departure.scheduledTime)}
Previous arrival:   ${fmt(previous.arrival)}
New arrival:        ${fmt(flight.arrival.scheduledTime)}

Please contact customer service if you need assistance.

The Airline Team`
        }))
    );
}

async function flightCancelled(flight, bookings) {
    const recipients = await recipientsFor(bookings);
    return sendAll(
        recipients.map(({ passenger }) => ({
            to: passenger.email,
            subject: `Flight Cancellation - ${flight.flightNumber}`,
            text: `Dear ${passenger.name},

We regret to inform you that flight ${flight.flightNumber} (${flight.departure.airportCity} to ${flight.arrival.airportCity}) has been cancelled.
Your booking has been cancelled. Please contact customer service for rebooking options.

The Airline Team`
        }))
    );
}

async function reviewRequested(flight, bookings) {
    const recipients = await recipientsFor(bookings);
    return sendAll(
        recipients.map(({ passenger }) => ({
            to: passenger.email,
            subject: `How was your flight ${flight.flightNumber}?`,
            text: `Dear ${passenger.name},

We would love your feedback on your recent flight ${flight.flightNumber} from ${flight.departure.airportCity}.
Please share it on the Feedback page of our website.

Thank you!
The Airline Team`
        }))
    );
}

module.exports = { bookingConfirmed, reminder, flightUpdated, flightCancelled, reviewRequested };
