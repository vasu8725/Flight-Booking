const mongoose = require('mongoose');

const endpoint = {
    airportCity: { type: String, required: true },
    scheduledTime: { type: Date, required: true },
    actualTime: { type: Date }
};

const FlightSchema = new mongoose.Schema(
    {
        flightNumber: { type: String, required: [true, 'Please enter flight number'], unique: true, trim: true },
        departure: endpoint,
        arrival: endpoint,
        capacity: {
            economySeats: { type: Number, required: true, min: 1 }
        },
        // Seats that are still free. Seats are reserved with an atomic $pull (see bookingService).
        seatAvailability: {
            economy: { type: [String], default: [] }
        },
        price: {
            economy: { type: Number, required: true, min: 0 }
        },
        status: { type: String, required: true, default: 'scheduled' },
        duration: { type: Number, required: true, min: 1 }, // minutes
        // Flags that make reminder emails exactly-once
        notificationsSent: {
            '24h': { type: Boolean, default: false },
            '12h': { type: Boolean, default: false },
            '2h': { type: Boolean, default: false }
        },
        reviewNotification: { type: Boolean, default: false }
    },
    { timestamps: true }
);

FlightSchema.index({ 'departure.airportCity': 1, 'arrival.airportCity': 1, 'departure.scheduledTime': 1 });
FlightSchema.index({ 'departure.scheduledTime': 1 });
FlightSchema.index({ 'arrival.scheduledTime': 1 });

module.exports = mongoose.model('Flight', FlightSchema);
