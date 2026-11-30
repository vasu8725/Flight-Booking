const express = require('express');
const { Passenger } = require('../models');
const { HttpError, asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { requireAdmin, requirePassenger } = require('../middleware/auth');

const router = express.Router();

router.get('/me', requirePassenger, asyncHandler(async (req, res) => {
    const passenger = await Passenger.findOne({ username: req.user.username });
    if (!passenger) throw new HttpError(404, 'Passenger not found');
    res.json(passenger);
}));

// Username is the account identity (bookings reference it), so only these fields can change
router.put('/me', requirePassenger, validate(schemas.passengerUpdate), asyncHandler(async (req, res) => {
    const passenger = await Passenger.findOneAndUpdate({ username: req.user.username }, req.body, { new: true, runValidators: true });
    if (!passenger) throw new HttpError(404, 'Passenger not found');
    res.json(passenger);
}));

router.get('/', requireAdmin, asyncHandler(async (_req, res) => res.json(await Passenger.find().sort({ createdAt: -1 }))));

module.exports = router;
