const { Airline, Booking } = require('../models');
const { HttpError } = require('../errors');
const config = require('../config');

/**
 * A passenger can review a flight only after completing it, and only once per flight.
 * The review is appended and the aggregate rating recomputed in ONE atomic update,
 * so concurrent reviews cannot corrupt the average.
 */
async function addReview({ username, flightNumber, rating, comment }) {
    const flew = await Booking.exists({ username, flightNumber, bookingStatus: 'completed' });
    if (!flew) throw new HttpError(403, 'You can only review flights that you have completed');

    const review = { username, flightNumber, rating, comment, createdAt: new Date() };
    try {
        return await Airline.findOneAndUpdate(
            { code: config.airlineCode(), reviews: { $not: { $elemMatch: { username, flightNumber } } } },
            [
                { $set: { code: config.airlineCode(), reviews: { $concatArrays: [{ $ifNull: ['$reviews', []] }, [review]] } } },
                { $set: { 'ratings.count': { $size: '$reviews' }, 'ratings.average': { $avg: '$reviews.rating' } } }
            ],
            { upsert: true, new: true }
        );
    } catch (err) {
        // The filter does not match when this user already reviewed the flight; the upsert then
        // collides with the unique airline code.
        if (err.code === 11000) throw new HttpError(409, 'You have already reviewed this flight');
        throw err;
    }
}

async function getReviews() {
    const airline = await Airline.findOne({ code: config.airlineCode() });
    if (!airline) return { ratings: { average: 0, count: 0 }, reviews: [] };
    return { ratings: airline.ratings, reviews: airline.reviews };
}

module.exports = { addReview, getReviews };
