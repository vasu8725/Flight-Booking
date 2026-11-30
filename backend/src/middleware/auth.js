const jwt = require('jsonwebtoken');
const config = require('../config');
const { HttpError } = require('../errors');

/** Sign a JWT for a passenger or admin. `role` is part of the signed payload. */
function signToken(account, role) {
    return jwt.sign({ username: account.username, role }, config.jwtSecret(), {
        subject: String(account._id),
        expiresIn: config.jwtExpiresIn(),
        algorithm: 'HS256'
    });
}

/** Require a valid Bearer token; sets req.user = { id, username, role }. */
function authenticate(req, _res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
        return next(new HttpError(401, 'Authentication required'));
    }
    try {
        const payload = jwt.verify(token, config.jwtSecret(), { algorithms: ['HS256'] });
        req.user = { id: payload.sub, username: payload.username, role: payload.role };
        return next();
    } catch (err) {
        return next(new HttpError(401, 'Invalid or expired token'));
    }
}

/** Role-based access control: authenticate, then allow only the listed roles. */
const requireRole = (...roles) => [
    authenticate,
    (req, _res, next) =>
        roles.includes(req.user.role)
            ? next()
            : next(new HttpError(403, 'You do not have permission to perform this action'))
];

const requirePassenger = requireRole('passenger');
const requireAdmin = requireRole('admin');
const requireAnyUser = requireRole('passenger', 'admin');

module.exports = { signToken, authenticate, requireRole, requirePassenger, requireAdmin, requireAnyUser };
