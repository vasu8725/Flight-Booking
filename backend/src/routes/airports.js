const express = require('express');
const { Airport, Flight } = require('../models');
const { HttpError, asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', asyncHandler(async (_req, res) => res.json(await Airport.find().sort({ city: 1 }))));

router.get('/country/:country', asyncHandler(async (req, res) => res.json(await Airport.find({ country: String(req.params.country) }).sort({ city: 1 }))));

router.get('/:city', asyncHandler(async (req, res) => {
    const airport = await Airport.findOne({ city: String(req.params.city) });
    if (!airport) throw new HttpError(404, 'Airport not found');
    res.json(airport);
}));

router.post('/', requireAdmin, validate(schemas.airport), asyncHandler(async (req, res) => {
    res.status(201).json(await Airport.create(req.body));
}));

router.put('/:city', requireAdmin, validate(schemas.airportUpdate), asyncHandler(async (req, res) => {
    const airport = await Airport.findOneAndUpdate({ city: String(req.params.city) }, req.body, { new: true, runValidators: true });
    if (!airport) throw new HttpError(404, 'Airport not found');
    res.json(airport);
}));

router.delete('/:city', requireAdmin, asyncHandler(async (req, res) => {
    const city = String(req.params.city);
    if (await Flight.exists({ $or: [{ 'departure.airportCity': city }, { 'arrival.airportCity': city }] })) {
        throw new HttpError(409, 'This airport is used by existing flights. Cancel those flights first.');
    }
    const airport = await Airport.findOneAndDelete({ city });
    if (!airport) throw new HttpError(404, 'Airport not found');
    res.json({ message: 'Airport deleted' });
}));

module.exports = router;
