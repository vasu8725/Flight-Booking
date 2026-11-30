import React, { useState } from 'react';
import '../admin.css';
import { api } from '../api';


export default function Admin1_5() {
    const [flightNumberToDelete, setFlightNumberToDelete] = useState('');

    const handleInputChange = (e) => {
        setFlightNumberToDelete(e.target.value);
    };

    const handleDeleteFlight = async (e) => {
        e.preventDefault();
        try {
            if (!window.confirm(`Cancel flight ${flightNumberToDelete}? All its bookings will be cancelled and passengers emailed.`)) return;
            const result = await api(`/api/flights/${encodeURIComponent(flightNumberToDelete.trim())}`, { method: 'DELETE' });
            alert(`Flight cancelled (${result.cancelledBookings} bookings cancelled)`);
            setFlightNumberToDelete('');
        } catch (error) {
            alert(`Could not cancel flight: ${error.message}`);
        }
    };

    return (
        <div className="main_4">
            <h3>Delete Flight</h3>
            <form onSubmit={handleDeleteFlight}>
                <div className='delete_4'>
                    <label htmlFor="flight-number" id="add">Flight Number :</label>
                    <input
                        type="text"
                        id="flight-number"
                        value={flightNumberToDelete}
                        onChange={handleInputChange}
                        placeholder='Enter Flight Number'
                        required
                    />
                </div>
                <button type="submit" className="delete-btn">
                    Delete Flight
                </button>
            </form>
        </div>
    );
}
