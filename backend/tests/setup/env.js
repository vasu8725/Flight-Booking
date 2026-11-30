process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456';
process.env.DISABLE_SCHEDULER = 'true';
delete process.env.BREVO_API_KEY;
