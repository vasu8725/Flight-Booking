const config = require('../src/config');

describe('config', () => {
    const saved = process.env.JWT_SECRET;
    afterEach(() => { process.env.JWT_SECRET = saved; process.env.NODE_ENV = 'test'; });
    test('refuses missing or short JWT secret', () => {
        delete process.env.JWT_SECRET;
        expect(() => config.jwtSecret()).toThrow(/JWT_SECRET/);
        process.env.JWT_SECRET = 'short';
        expect(() => config.jwtSecret()).toThrow(/JWT_SECRET/);
    });
    test('refuses the example secret in production', () => {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'dev-only-change-me-dev-only-change-me-000';
        expect(() => config.jwtSecret()).toThrow(/example/);
    });
});
