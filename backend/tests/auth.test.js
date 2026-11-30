const jwt = require('jsonwebtoken');
const { app, request, makePassenger, makeAdmin, auth } = require('./helpers');
const { Passenger } = require('../src/models');

const reg = { username: 'alice', password: 'secret123', email: 'Alice@Example.com', name: 'Alice', contact: '9999999999' };

describe('auth', () => {
    test('register hashes the password and returns a token', async () => {
        const res = await request(app).post('/api/auth/register').send(reg);
        expect(res.status).toBe(201);
        expect(res.body.token).toBeTruthy();
        expect(res.body.user.role).toBe('passenger');
        const stored = await Passenger.findOne({ username: 'alice' });
        expect(stored.hashedPassword).not.toBe('secret123');
        expect(stored.hashedPassword).toMatch(/^\$2[aby]\$/);
        expect(stored.email).toBe('alice@example.com');
        expect(JSON.stringify(res.body)).not.toMatch(/hashedPassword/);
    });
    test('duplicate username -> 409', async () => {
        await request(app).post('/api/auth/register').send(reg);
        expect((await request(app).post('/api/auth/register').send(reg)).status).toBe(409);
    });
    test('weak password / bad email rejected', async () => {
        expect((await request(app).post('/api/auth/register').send({ ...reg, password: 'short' })).status).toBe(400);
        expect((await request(app).post('/api/auth/register').send({ ...reg, email: 'nope' })).status).toBe(400);
    });
    test('login success and failure', async () => {
        await request(app).post('/api/auth/register').send(reg);
        expect((await request(app).post('/api/auth/login').send({ username: 'alice', password: 'secret123' })).status).toBe(200);
        expect((await request(app).post('/api/auth/login').send({ username: 'alice', password: 'wrong-pass' })).status).toBe(401);
        expect((await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'wrong-pass' })).status).toBe(401);
    });
    test('passenger credentials cannot log in as admin', async () => {
        await request(app).post('/api/auth/register').send(reg);
        expect((await request(app).post('/api/auth/login').send({ username: 'alice', password: 'secret123', role: 'admin' })).status).toBe(401);
    });
    test('NoSQL operator injection in login is rejected', async () => {
        await request(app).post('/api/auth/register').send(reg);
        const res = await request(app).post('/api/auth/login').send({ username: { $ne: null }, password: { $ne: null } });
        expect(res.status).toBe(400);
    });
    test('role cannot be self-assigned at registration', async () => {
        const res = await request(app).post('/api/auth/register').send({ ...reg, role: 'admin' });
        expect(res.body.user.role).toBe('passenger');
        expect((await request(app).get('/api/passengers').set(auth(res.body.token))).status).toBe(403);
    });
    test('/me works with a valid token only', async () => {
        const { token } = await makePassenger();
        expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(200);
        expect((await request(app).get('/api/auth/me')).status).toBe(401);
    });
    test('tampered, alg=none, wrong-secret and expired tokens are rejected', async () => {
        const { passenger } = await makePassenger();
        const forgedAdmin = jwt.sign({ username: passenger.username, role: 'admin' }, 'some-other-secret-some-other-secret-1', { subject: String(passenger._id) });
        expect((await request(app).get('/api/passengers').set(auth(forgedAdmin))).status).toBe(401);
        const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ username: 'x', role: 'admin', sub: 'x' })).toString('base64url')}.`;
        expect((await request(app).get('/api/passengers').set(auth(none))).status).toBe(401);
        const expired = jwt.sign({ username: passenger.username, role: 'passenger' }, process.env.JWT_SECRET, { subject: String(passenger._id), expiresIn: -10 });
        expect((await request(app).get('/api/auth/me').set(auth(expired))).status).toBe(401);
        const { token } = await makePassenger();
        const [h, p, s] = token.split('.');
        const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
        payload.role = 'admin';
        const tampered = `${h}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${s}`;
        expect((await request(app).get('/api/passengers').set(auth(tampered))).status).toBe(401);
    });
    test('only an admin can create another admin', async () => {
        const { token: pt } = await makePassenger();
        const { token: at } = await makeAdmin();
        const body = { username: 'newadmin', password: 'password123' };
        expect((await request(app).post('/api/auth/admins').send(body)).status).toBe(401);
        expect((await request(app).post('/api/auth/admins').set(auth(pt)).send(body)).status).toBe(403);
        expect((await request(app).post('/api/auth/admins').set(auth(at)).send(body)).status).toBe(201);
    });
});
