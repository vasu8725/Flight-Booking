const cron = require('node-cron');
const { Booking, Flight } = require('../models');
const config = require('../config');
const notifications = require('./notifications');

const HOUR_MS = 60 * 60 * 1000;

/** Which reminder (if any) is due for a flight departing in `hoursUntil` hours. */
function reminderInterval(hoursUntil) {
    if (hoursUntil <= 0) return null;
    if (hoursUntil <= 2) return '2h';
    if (hoursUntil <= 12) return '12h';
    if (hoursUntil <= 24) return '24h';
    return null;
}

/** Flights currently in the air get a "departed" status. */
async function markDepartedFlights(now) {
    const flights = await Flight.find({
        'departure.scheduledTime': { $lte: now },
        'arrival.scheduledTime': { $gt: now },
        status: { $not: /^(departed|cancelled)/ }
    });
    for (const flight of flights) {
        flight.status = `departed ${flight.departure.airportCity} at ${flight.departure.scheduledTime.toISOString()}`;
        // eslint-disable-next-line no-await-in-loop
        await flight.save();
    }
    return flights.length;
}

/**
 * Send the 24h / 12h / 2h reminders. The flag is claimed with an atomic conditional update
 * BEFORE emailing, so each reminder is sent exactly once even if jobs overlap or several
 * server instances are running.
 */
async function sendDueReminders(now) {
    const upcoming = await Flight.find({
        'departure.scheduledTime': { $gt: now, $lte: new Date(now.getTime() + 24 * HOUR_MS) },
        status: { $ne: 'cancelled' }
    });
    let sent = 0;
    for (const flight of upcoming) {
        const interval = reminderInterval((flight.departure.scheduledTime.getTime() - now.getTime()) / HOUR_MS);
        if (!interval) continue;
        // eslint-disable-next-line no-await-in-loop
        const claimed = await Flight.findOneAndUpdate({ _id: flight._id, [`notificationsSent.${interval}`]: false }, { $set: { [`notificationsSent.${interval}`]: true } });
        if (!claimed) continue;
        // eslint-disable-next-line no-await-in-loop
        const bookings = await Booking.find({ flightId: flight._id, bookingStatus: 'confirmed' });
        // eslint-disable-next-line no-await-in-loop
        await notifications.reminder(flight, interval, bookings);
        sent += 1;
    }
    return sent;
}

/** Landed flights: mark bookings completed, set the status and ask passengers for a review. */
async function processArrivedFlights(now) {
    const arrived = await Flight.find({ 'arrival.scheduledTime': { $lte: now }, reviewNotification: false, status: { $ne: 'cancelled' } });
    let processed = 0;
    for (const flight of arrived) {
        // eslint-disable-next-line no-await-in-loop
        const claimed = await Flight.findOneAndUpdate(
            { _id: flight._id, reviewNotification: false },
            { $set: { reviewNotification: true, status: `reached ${flight.arrival.airportCity} at ${flight.arrival.scheduledTime.toISOString()}` } }
        );
        if (!claimed) continue;
        // eslint-disable-next-line no-await-in-loop
        await Booking.updateMany({ flightId: flight._id, bookingStatus: 'confirmed' }, { $set: { bookingStatus: 'completed' } });
        // eslint-disable-next-line no-await-in-loop
        const completed = await Booking.find({ flightId: flight._id, bookingStatus: 'completed' });
        // eslint-disable-next-line no-await-in-loop
        await notifications.reviewRequested(flight, completed);
        processed += 1;
    }
    return processed;
}

/** Remove flights that landed a while ago; bookings keep their own snapshot of the flight. */
async function deleteStaleFlights(now) {
    const cutoff = new Date(now.getTime() - config.flightRetentionHours() * HOUR_MS);
    const result = await Flight.deleteMany({ 'arrival.scheduledTime': { $lt: cutoff }, reviewNotification: true });
    return result.deletedCount;
}

async function runScheduledJobs(now = new Date()) {
    const departed = await markDepartedFlights(now);
    const reminders = await sendDueReminders(now);
    const arrived = await processArrivedFlights(now);
    const deleted = await deleteStaleFlights(now);
    return { departed, reminders, arrived, deleted };
}

let running = false;

/** Runs every minute. The `running` guard stops a slow run from overlapping the next one. */
function startScheduler(extraJob) {
    return cron.schedule('* * * * *', async () => {
        if (running) return;
        running = true;
        try {
            await runScheduledJobs();
            if (extraJob) await extraJob();
        } catch (err) {
            console.error('Scheduled job failed:', err);
        } finally {
            running = false;
        }
    });
}

module.exports = { reminderInterval, runScheduledJobs, startScheduler, markDepartedFlights, sendDueReminders, processArrivedFlights, deleteStaleFlights };
