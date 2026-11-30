const COLUMNS = 'ABCDEF';
const MAX_SEATS = 180; // 30 rows x 6 columns, the seat map shown in the UI

/** Seat labels 1A..1F, 2A..2F, ... for the given capacity. */
function generateSeats(count) {
    const seats = [];
    for (let i = 0; i < count; i += 1) {
        seats.push(`${Math.floor(i / COLUMNS.length) + 1}${COLUMNS[i % COLUMNS.length]}`);
    }
    return seats;
}

module.exports = { generateSeats, MAX_SEATS };
