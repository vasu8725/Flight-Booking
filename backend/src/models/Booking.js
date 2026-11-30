const mongoose = require('mongoose');

const endpoint = {
    airportCity: { type: String, required: true },
    scheduledTime: { type: Date, required: true },
    actualTime: { type: Date }
};

const BookingSchema = new mongoose.Schema(
    {
        flightId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flight', required: true },
        username: { type: String, required: true },
        bookingStatus: { type: String, enum: ['confirmed', 'cancelled', 'completed'], default: 'confirmed' },
        bookingDate: { type: Date, default: Date.now },
        // Snapshot of the flight at booking time
        flightNumber: { type: String, required: true },
        departure: endpoint,
        arrival: endpoint,
        duration: { type: Number, required: true },
        seat: { type: String, required: true },
        seatClass: { type: String, required: true, default: 'economy' },
        price: { type: Number, required: true, min: 0 }, // always taken from the Flight, never from the client
        checkinStatus: { type: String, enum: ['checked-in', 'not-checked-in'], default: 'not-checked-in' }
    },
    { timestamps: true }
);

BookingSchema.index({ username: 1, bookingStatus: 1 });
BookingSchema.index({ flightId: 1, bookingStatus: 1 });
// Database-level backstop: a seat can have at most one *confirmed* booking per flight.
BookingSchema.index(
    { flightId: 1, seat: 1 },
    { unique: true, partialFilterExpression: { bookingStatus: 'confirmed' } }
);

module.exports = mongoose.model('Booking', BookingSchema);
