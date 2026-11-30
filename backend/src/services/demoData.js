const { Airport, Flight } = require('../models');
const { generateSeats } = require('./seats');

const AIRPORTS = [
    { name: 'Indira Gandhi International Airport', code: 'DEL', city: 'Delhi', country: 'India' },
    { name: 'Chhatrapati Shivaji Maharaj International Airport', code: 'BOM', city: 'Mumbai', country: 'India' },
    { name: 'Kempegowda International Airport', code: 'BLR', city: 'Bengaluru', country: 'India' },
    { name: 'Rajiv Gandhi International Airport', code: 'HYD', city: 'Hyderabad', country: 'India' },
    { name: 'Chennai International Airport', code: 'MAA', city: 'Chennai', country: 'India' }
];

// [from, to, departure hour (UTC), duration minutes, price]
const ROUTES = [
    ['Delhi', 'Mumbai', 6, 130, 5200], ['Mumbai', 'Delhi', 9, 130, 5400],
    ['Delhi', 'Bengaluru', 7, 165, 6100], ['Bengaluru', 'Delhi', 12, 165, 6000],
    ['Mumbai', 'Hyderabad', 8, 95, 3900], ['Hyderabad', 'Mumbai', 14, 95, 3800],
    ['Hyderabad', 'Chennai', 10, 80, 3200], ['Chennai', 'Hyderabad', 16, 80, 3300],
    ['Bengaluru', 'Chennai', 11, 60, 2800], ['Chennai', 'Bengaluru', 18, 60, 2700]
];

async function seedAirports() {
    for (const airport of AIRPORTS) {
        // eslint-disable-next-line no-await-in-loop
        await Airport.updateOne({ city: airport.city }, { $setOnInsert: airport }, { upsert: true });
    }
}

/** Idempotently make sure demo flights exist for the next `days` days (flight numbers are unique per day). */
async function topUpDemoFlights(days = 14, now = new Date()) {
    let created = 0;
    for (let d = 0; d < days; d += 1) {
        const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + d));
        const stamp = day.toISOString().slice(5, 10).replace('-', '');
        for (let r = 0; r < ROUTES.length; r += 1) {
            const [from, to, hour, minutes, price] = ROUTES[r];
            const departure = new Date(day.getTime() + hour * 3600 * 1000);
            if (departure <= now) continue;
            const flightNumber = `FB${100 + r}-${stamp}`;
            const arrival = new Date(departure.getTime() + minutes * 60000);
            // eslint-disable-next-line no-await-in-loop
            const result = await Flight.updateOne(
                { flightNumber },
                {
                    $setOnInsert: {
                        flightNumber,
                        departure: { airportCity: from, scheduledTime: departure, actualTime: departure },
                        arrival: { airportCity: to, scheduledTime: arrival, actualTime: arrival },
                        capacity: { economySeats: 60 },
                        seatAvailability: { economy: generateSeats(60) },
                        price: { economy: price },
                        status: 'scheduled',
                        duration: minutes
                    }
                },
                { upsert: true }
            );
            if (result.upsertedCount) created += 1;
        }
    }
    return created;
}

async function seedDemoData(days = 14) {
    await seedAirports();
    return topUpDemoFlights(days);
}

module.exports = { seedDemoData, seedAirports, topUpDemoFlights };
