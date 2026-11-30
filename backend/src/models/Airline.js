const mongoose = require('mongoose');

// One document holds the airline's reviews and its aggregate rating.
const AirlineSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true },
    reviews: [
        {
            username: { type: String, required: true },
            flightNumber: { type: String, required: true },
            comment: { type: String, required: true },
            rating: { type: Number, required: true, min: 1, max: 5 },
            createdAt: { type: Date, default: Date.now }
        }
    ],
    ratings: {
        average: { type: Number, default: 0 },
        count: { type: Number, default: 0 }
    }
});

module.exports = mongoose.model('Airline', AirlineSchema);
