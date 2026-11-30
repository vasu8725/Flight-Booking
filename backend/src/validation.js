const { z } = require('zod');
const { HttpError } = require('./errors');

/**
 * Validate and sanitise req[source] with a zod schema.
 * Because every field is parsed into a primitive type, objects such as {"$ne": null}
 * (NoSQL operator injection) are rejected before they can reach a query.
 */
const validate = (schema, source = 'body') => (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
        const issue = result.error.issues[0];
        const field = issue.path.join('.');
        return next(new HttpError(400, field ? `${field}: ${issue.message}` : issue.message));
    }
    req[source] = result.data;
    next();
};

// HTML forms send '' for untouched optional fields: treat blank as "not provided"
const blank = (schema) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const str = (min = 1, max = 200) => z.string().trim().min(min).max(max);
const username = z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.-]+$/, 'only letters, numbers, ".", "_" and "-" are allowed');
const password = z.string().min(8, 'must be at least 8 characters').max(72);
const email = z.string().trim().toLowerCase().email().max(254);
const contact = z.string().trim().regex(/^[0-9+\-\s()]{7,20}$/, 'must be a valid phone number');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date in YYYY-MM-DD format');
const seat = z.string().trim().toUpperCase().regex(/^\d{1,3}[A-F]$/, 'must look like 12C');
const airportCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,4}$/, 'must be 2-4 letters or digits');

const schemas = {
    register: z.object({ username, password, email, name: str(1, 100), contact }),
    login: z.object({ username: str(1, 60), password: z.string().min(1).max(200), role: z.enum(['passenger', 'admin']).default('passenger') }),
    createAdmin: z.object({ username, password }),

    airport: z.object({ name: str(1, 150), code: airportCode, city: str(1, 100), country: str(1, 100) }),
    airportUpdate: z.object({ name: str(1, 150).optional(), code: airportCode.optional(), country: str(1, 100).optional() }),

    flight: z.object({
        flightNumber: str(2, 20),
        departure: z.object({ airportCity: str(1, 100), scheduledTime: z.coerce.date(), actualTime: blank(z.coerce.date()) }),
        arrival: z.object({ airportCity: str(1, 100), scheduledTime: z.coerce.date(), actualTime: blank(z.coerce.date()) }),
        capacity: z.object({ economySeats: z.coerce.number().int().min(1).max(180) }),
        price: z.object({ economy: z.coerce.number().min(0).max(10000000) }),
        status: blank(str(1, 100)),
        duration: blank(z.coerce.number().int().min(1).max(3000))
    }),
    flightUpdate: z.object({
        departure: z.object({ airportCity: str(1, 100).optional(), scheduledTime: z.coerce.date().optional(), actualTime: blank(z.coerce.date()) }).optional(),
        arrival: z.object({ airportCity: str(1, 100).optional(), scheduledTime: z.coerce.date().optional(), actualTime: blank(z.coerce.date()) }).optional(),
        price: z.object({ economy: z.coerce.number().min(0).max(10000000) }).optional(),
        status: blank(str(1, 100))
    }),
    recurringQuery: z.object({ count: z.coerce.number().int().min(1).max(90) }),

    searchQuery: z.object({
        from: str(1, 100),
        to: str(1, 100),
        startDate: day,
        endDate: blank(day),
        tripType: z.enum(['oneway', 'roundtrip']).default('oneway')
    }),
    byDateQuery: z.object({ startDate: day }),

    booking: z.object({ flightNumber: str(2, 20), seat }),
    passengerUpdate: z.object({ name: str(1, 100).optional(), email: email.optional(), contact: contact.optional() }),
    review: z.object({ flightNumber: str(2, 20), rating: z.coerce.number().int().min(1).max(5), comment: str(1, 1000) })
};

module.exports = { validate, schemas };
