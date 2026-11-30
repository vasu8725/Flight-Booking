const express = require('express');
const { asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { requireAdmin } = require('../middleware/auth');
const flights = require('../services/flightService');
const { Flight } = require('../models');

const router = express.Router();

// ---- public: search, status and seat map ----
router.get('/search', validate(schemas.searchQuery, 'query'), asyncHandler(async (req, res) => {
    res.json(await flights.searchFlights(req.query));
}));

router.get('/:flightNumber/seats', asyncHandler(async (req, res) => {
    const flight = await flights.getFlight(String(req.params.flightNumber));
    res.json(flight.seatAvailability);
}));

// ---- admin only ----
router.get('/', requireAdmin, asyncHandler(async (_req, res) => res.json(await Flight.find().sort({ 'departure.scheduledTime': 1 }))));

router.get('/by-date', requireAdmin, validate(schemas.byDateQuery, 'query'), asyncHandler(async (req, res) => {
    res.json(await flights.flightsOnDay(req.query.startDate));
}));

router.post('/', requireAdmin, validate(schemas.flight), asyncHandler(async (req, res) => {
    res.status(201).json(await flights.createFlight(req.body));
}));

router.post('/daily', requireAdmin, validate(schemas.recurringQuery, 'query'), validate(schemas.flight), asyncHandler(async (req, res) => {
    const created = await flights.createRecurringFlights(req.body, req.query.count, 1);
    res.status(201).json({ message: 'Flights added successfully', count: created.length });
}));

router.post('/weekly', requireAdmin, validate(schemas.recurringQuery, 'query'), validate(schemas.flight), asyncHandler(async (req, res) => {
    const created = await flights.createRecurringFlights(req.body, req.query.count, 7);
    res.status(201).json({ message: 'Flights added successfully', count: created.length });
}));

router.put('/:flightNumber', requireAdmin, validate(schemas.flightUpdate), asyncHandler(async (req, res) => {
    res.json(await flights.updateFlight(String(req.params.flightNumber), req.body));
}));

router.delete('/:flightNumber', requireAdmin, asyncHandler(async (req, res) => {
    const result = await flights.cancelFlight(String(req.params.flightNumber));
    res.json({ message: 'Flight cancelled and passengers notified', ...result });
}));

// Public flight lookup by number (flight status page). Registered last so it never shadows the routes above.
router.get('/:flightNumber', asyncHandler(async (req, res) => {
    res.json(await flights.getFlight(String(req.params.flightNumber)));
}));

module.exports = router;
