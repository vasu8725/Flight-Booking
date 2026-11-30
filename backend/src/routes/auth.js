const express = require('express');
const bcrypt = require('bcryptjs');
const { Admin, Passenger } = require('../models');
const { HttpError, asyncHandler } = require('../errors');
const { validate, schemas } = require('../validation');
const { signToken, requireAdmin, requireAnyUser } = require('../middleware/auth');

const router = express.Router();

// Compared against when the username does not exist, so response time does not reveal valid usernames
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicUser = (account, role) => ({ id: account._id, username: account.username, role, ...(role === 'passenger' ? { name: account.name, email: account.email } : {}) });

// Passenger sign-up (admin accounts can NOT be created here)
router.post('/register', validate(schemas.register), asyncHandler(async (req, res) => {
    const { username, password, email, name, contact } = req.body;
    if (await Passenger.exists({ username })) throw new HttpError(409, 'Username already exists');
    const passenger = await Passenger.create({ username, hashedPassword: await bcrypt.hash(password, 12), email, name, contact });
    res.status(201).json({ token: signToken(passenger, 'passenger'), user: publicUser(passenger, 'passenger') });
}));

router.post('/login', validate(schemas.login), asyncHandler(async (req, res) => {
    const { username, password, role } = req.body;
    const Model = role === 'admin' ? Admin : Passenger;
    const account = await Model.findOne({ username });
    const ok = await bcrypt.compare(password, account ? account.hashedPassword : DUMMY_HASH);
    if (!account || !ok) throw new HttpError(401, 'Invalid username or password');
    res.json({ token: signToken(account, role), user: publicUser(account, role) });
}));

router.get('/me', requireAnyUser, asyncHandler(async (req, res) => {
    const Model = req.user.role === 'admin' ? Admin : Passenger;
    const account = await Model.findOne({ username: req.user.username });
    if (!account) throw new HttpError(401, 'Account no longer exists');
    res.json({ user: publicUser(account, req.user.role) });
}));

// Only an existing admin can create another admin
router.post('/admins', requireAdmin, validate(schemas.createAdmin), asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    if (await Admin.exists({ username })) throw new HttpError(409, 'Username already exists');
    const admin = await Admin.create({ username, hashedPassword: await bcrypt.hash(password, 12) });
    res.status(201).json({ user: publicUser(admin, 'admin') });
}));

module.exports = router;
