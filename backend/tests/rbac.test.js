const { app, request, makePassenger, makeAdmin, auth } = require('./helpers');

// [method, path, who may call it]
const adminOnly = [
    ['get', '/api/flights'], ['get', '/api/flights/by-date?startDate=2030-01-01'], ['post', '/api/flights'],
    ['post', '/api/flights/daily?count=2'], ['post', '/api/flights/weekly?count=2'], ['put', '/api/flights/X1'], ['delete', '/api/flights/X1'],
    ['post', '/api/airports'], ['put', '/api/airports/Delhi'], ['delete', '/api/airports/Delhi'],
    ['get', '/api/passengers'], ['get', '/api/bookings'], ['post', '/api/auth/admins']
];
const passengerOnly = [['post', '/api/bookings'], ['get', '/api/bookings/mine'], ['get', '/api/passengers/me'], ['put', '/api/passengers/me'], ['post', '/api/reviews']];

describe('RBAC matrix', () => {
    test.each(adminOnly)('admin-only %s %s', async (method, path) => {
        const { token: pt } = await makePassenger();
        const { token: at } = await makeAdmin();
        expect((await request(app)[method](path)).status).toBe(401);
        expect((await request(app)[method](path).set(auth(pt)).send({})).status).toBe(403);
        expect([401, 403]).not.toContain((await request(app)[method](path).set(auth(at)).send({})).status);
    });
    test.each(passengerOnly)('passenger-only %s %s', async (method, path) => {
        const { token: pt } = await makePassenger();
        const { token: at } = await makeAdmin();
        expect((await request(app)[method](path)).status).toBe(401);
        expect((await request(app)[method](path).set(auth(at)).send({})).status).toBe(403);
        expect([401, 403]).not.toContain((await request(app)[method](path).set(auth(pt)).send({})).status);
    });
    test('public endpoints need no token', async () => {
        expect((await request(app).get('/api/airports')).status).toBe(200);
        expect((await request(app).get('/api/reviews')).status).toBe(200);
        expect((await request(app).get('/health')).status).toBe(200);
    });
});
