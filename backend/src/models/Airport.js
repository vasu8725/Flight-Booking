const mongoose = require('mongoose');

// The UI identifies airports by city (flights store `airportCity`), so city is unique.
const AirportSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        city: { type: String, required: true, unique: true, trim: true },
        country: { type: String, required: true, trim: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Airport', AirportSchema);
