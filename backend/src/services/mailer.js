const nodemailer = require('nodemailer');
const config = require('../config');

let smtp; // undefined = not created yet, null = SMTP not configured
let warned = false;

function getSmtp() {
    if (smtp !== undefined) return smtp;
    const mail = config.mail();
    if (!mail.host || !mail.user || !mail.pass) {
        smtp = null;
        return smtp;
    }
    smtp = nodemailer.createTransport({
        host: mail.host,
        port: mail.port,
        secure: mail.port === 465,
        auth: { user: mail.user, pass: mail.pass },
        connectionTimeout: 10000,
        socketTimeout: 15000
    });
    return smtp;
}

/** Brevo transactional email API (plain HTTPS on port 443, so it works where SMTP is blocked). */
async function sendViaBrevo({ to, subject, text }, mail) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': mail.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: mail.fromName, email: mail.from }, to: [{ email: to }], subject, textContent: text }),
        signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`Brevo responded ${response.status} ${body.slice(0, 200)}`);
    }
}

/**
 * Send one email. Never throws: a failed or unconfigured mail provider must not break
 * bookings. Returns true when the message was accepted by the provider.
 */
async function sendMail(message) {
    const mail = config.mail();
    try {
        if (mail.brevoApiKey) {
            if (!mail.from) throw new Error('MAIL_FROM (a sender verified in Brevo) is required when BREVO_API_KEY is set');
            await sendViaBrevo(message, mail);
            return true;
        }
        const transport = getSmtp();
        if (!transport) {
            if (!warned) {
                console.warn('Email is not configured (set BREVO_API_KEY, or SMTP_HOST/SMTP_USER/SMTP_PASS); notification emails are skipped.');
                warned = true;
            }
            return false;
        }
        await transport.sendMail({ from: mail.from, to: message.to, subject: message.subject, text: message.text });
        return true;
    } catch (err) {
        console.error(`Failed to send email to ${message.to}:`, err.message);
        return false;
    }
}

module.exports = { sendMail };
