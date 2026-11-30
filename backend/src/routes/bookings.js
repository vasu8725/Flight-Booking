const express = require('express');
const { Booking } = require('../models');
const { asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { requireAdmin, requirePassenger, requireAnyUser } = require('../middleware/auth');
const bookings = require('../services/bookingService');

const router = express.Router();

// The passenger is taken from the verified token, the price from the flight record.
router.post('/', requirePassenger, validate(schemas.booking), asyncHandler(async (req, res) => {
    const booking = await bookings.createBooking({ username: req.user.username, flightNumber: req.body.flightNumber, seat: req.body.seat });
    res.status(201).json(booking);
}));

router.get('/mine', requirePassenger, asyncHandler(async (req, res) => {
    res.json(await bookings.bookingsForPassenger(req.user.username));
}));

router.get('/', requireAdmin, asyncHandler(async (_req, res) => res.json(await Booking.find().sort({ createdAt: -1 }))));

router.get('/:id', requireAnyUser, asyncHandler(async (req, res) => {
    res.json(await bookings.getOwnedBooking(req.params.id, req.user));
}));

router.put('/:id/checkin', requirePassenger, asyncHandler(async (req, res) => {
    await bookings.checkIn(req.params.id, req.user);
    res.json({ message: 'Check-in status updated successfully' });
}));

router.delete('/:id', requireAnyUser, asyncHandler(async (req, res) => {
    await bookings.cancelBooking(req.params.id, req.user);
    res.json({ message: 'Booking cancelled successfully' });
}));

module.exports = router;
