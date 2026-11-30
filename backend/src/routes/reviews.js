const express = require('express');
const { asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { requirePassenger } = require('../middleware/auth');
const reviews = require('../services/reviewService');

const router = express.Router();

router.get('/', asyncHandler(async (_req, res) => res.json(await reviews.getReviews())));

router.post('/', requirePassenger, validate(schemas.review), asyncHandler(async (req, res) => {
    await reviews.addReview({ username: req.user.username, ...req.body });
    res.status(201).json(await reviews.getReviews());
}));

module.exports = router;
