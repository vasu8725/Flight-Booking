const bcrypt = require('bcryptjs');
const { Admin } = require('../models');
const config = require('../config');

/**
 * Create the first admin from ADMIN_USERNAME / ADMIN_PASSWORD when it does not exist yet.
 * There is no public admin sign-up: further admins can only be created by an existing admin.
 */
async function ensureAdminFromEnv() {
    const { username, password } = config.adminBootstrap();
    if (!username || !password) return null;
    if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
    if (await Admin.exists({ username })) return null;
    const admin = await Admin.create({ username, hashedPassword: await bcrypt.hash(password, 12) });
    console.log(`Created admin account "${username}".`);
    return admin;
}

module.exports = { ensureAdminFromEnv };
