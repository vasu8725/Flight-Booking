import React, { useState } from 'react';
import '../admin.css';
import { api } from '../api';


// datetime-local gives local time without a zone; send an absolute instant
const toIso = (v) => new Date(v).toISOString();

export default function Admin1_4() {
    const [flightNumber, setFlightNumber] = useState('');
    const [depAirport, setDepAirport] = useState('');
    const [arrAirport, setArrAirport] = useState('');
    const [depScheduledTime, setDepScheduledTime] = useState('');
    const [depActualTime, setDepActualTime] = useState('');
    const [arrScheduledTime, setArrScheduledTime] = useState('');
    const [arrActualTime, setArrActualTime] = useState('');
    const [economySeats, setEconomySeats] = useState('');
    const [economyPrice, setEconomyPrice] = useState('');
    const [flightStatus, setFlightStatus] = useState('');
    const [count, setCount] = useState(1);
    const [flightDuration, setFlightDuration] = useState('');

    const handleFlightNumberChange = (e) => {
        setFlightNumber(e.target.value);
    }
    
    const handleDepAirportChange = (e) => {
        setDepAirport(e.target.value);
    }
    
    const handleArrAirportChange = (e) => {
        setArrAirport(e.target.value);
    }
    
    const handleDepScheduledTimeChange = (e) => {
        setDepScheduledTime(e.target.value);
    }
    
    const handleDepActualTimeChange = (e) => {
        setDepActualTime(e.target.value);
    }
    
    const handleArrScheduledTimeChange = (e) => {
        setArrScheduledTime(e.target.value);
    }
    
    const handleArrActualTimeChange = (e) => {
        setArrActualTime(e.target.value);
    }
    
    const handleEconomySeatsChange = (e) => {
        setEconomySeats(e.target.value);
    }
    
    const handleEconomyPriceChange = (e) => {
        setEconomyPrice(e.target.value);
    }
    
    const handleFlightStatusChange = (e) => {
        setFlightStatus(e.target.value);
    }
    
    const handleFlightDurationChange = (e) => {
        setFlightDuration(e.target.value);
    }    

    const handleCountChange = (e) => {
        setCount(e.target.value);
    }

    const handleAddFlight = async (e) => {
        e.preventDefault();
        try {
            const data = await api('/api/flights/weekly', {
                method: 'POST',
                query: { count }, body: {
                    departure: { airportCity: depAirport, scheduledTime: toIso(depScheduledTime), actualTime: depActualTime ? toIso(depActualTime) : '' },
                    arrival: { airportCity: arrAirport, scheduledTime: toIso(arrScheduledTime), actualTime: arrActualTime ? toIso(arrActualTime) : '' },
                    flightNumber: flightNumber.trim(),
                    capacity: { economySeats },
                    price: { economy: economyPrice },
                    status: flightStatus,
                    duration: flightDuration
                }
            });
            alert(data.count ? `${data.count} flights added` : 'Flight added');
            resetFormFields();
        } catch (error) {
            alert(`Could not add flight: ${error.message}`);
        }
    };
    const resetFormFields = () => {
        setFlightNumber('');
        setDepAirport('');
        setArrAirport('');
        setDepScheduledTime('');
        setDepActualTime('');
        setArrScheduledTime('');
        setArrActualTime('');
        setEconomySeats('');
        setEconomyPrice('');
        setFlightStatus('');
        setFlightDuration('');
        setCount(1);
    };
    return (
        <div id="manage-flights-section" className="">
            {true && (
                <form id="daily-flight-form" className="" onSubmit={handleAddFlight}>
                    <h3>Add Weekly Flight</h3>
                    <label htmlFor="flight-number-daily">Flight Number:</label>
                    <input
                        type="text"
                        id="flight-number-daily"
                        name="flight-number-daily"
                        value={flightNumber}
                        onChange={handleFlightNumberChange}
                        required
                    />

                    <label htmlFor="dep-airport-daily">Departure AirportCity:</label>
                    <input
                        type="text"
                        id="dep-airport-daily"
                        name="dep-airport-daily"
                        value={depAirport}
                        onChange={handleDepAirportChange}
                        required
                    />

                    <label htmlFor="arr-airport-daily">Arrival AirportCity:</label>
                    <input
                        type="text"
                        id="arr-airport-daily"
                        name="arr-airport-daily"
                        value={arrAirport}
                        onChange={handleArrAirportChange}
                        required
                    />

                    <label htmlFor="dep-scheduled-time-daily">Departure Scheduled time:</label>
                    <input
                        type="datetime-local"
                        id="dep-scheduled-time-daily"
                        name="dep-scheduled-time-daily"
                        value={depScheduledTime}
                        onChange={handleDepScheduledTimeChange}
                        required
                    />

                    <label htmlFor="dep-actual-time-daily">Departure Actual time:</label>
                    <input
                        type="datetime-local"
                        id="dep-actual-time-daily"
                        name="dep-actual-time-daily"
                        value={depActualTime}
                        onChange={handleDepActualTimeChange}
                    />

                    <label htmlFor="arr-scheduled-time-daily">Arrival Scheduled time:</label>
                    <input
                        type="datetime-local"
                        id="arr-scheduled-time-daily"
                        name="arr-scheduled-time-daily"
                        value={arrScheduledTime}
                        onChange={handleArrScheduledTimeChange}
                        required
                    />

                    <label htmlFor="arr-actual-time-daily">Arrival Actual time:</label>
                    <input
                        type="datetime-local"
                        id="arr-actual-time-daily"
                        name="arr-actual-time-daily"
                        value={arrActualTime}
                        onChange={handleArrActualTimeChange}
                    />

                    <label htmlFor="economy-seats-daily">Economy Seats:</label>
                    <input
                        type="number"
                        id="economy-seats-daily"
                        name="economy-seats-daily"
                        value={economySeats}
                        onChange={handleEconomySeatsChange}
                        required
                    />

                    <label htmlFor="economy-price-daily">Economy Price:</label>
                    <input
                        type="number"
                        id="economy-price-daily"
                        name="economy-price-daily"
                        value={economyPrice}
                        onChange={handleEconomyPriceChange}
                        required
                    />

                    <label htmlFor="flight-status-daily">Flight Status (optional, default "scheduled"):</label>
                    <input
                        type="text"
                        id="flight-status-daily"
                        name="flight-status-daily"
                        value={flightStatus}
                        onChange={handleFlightStatusChange}
                    />

                    <label htmlFor="flight-duration-daily">Flight Duration in minutes (optional, calculated if blank):</label>
                    <input
                        type="number"
                        id="flight-duration-daily"
                        name="flight-duration-daily"
                        value={flightDuration}
                        onChange={handleFlightDurationChange}
                    />
                    <label htmlFor="count-daily">Count(Number of Weeks on this Day):</label>
                    <input
                        type="number"
                        id="count-daily"
                        name="count-daily"
                        value={count}
                        onChange={handleCountChange}
                        required
                    />
                    <button type="submit" id="submit-daily-flight-btn">
                        Add weekly Flight
                    </button>
                </form>
            )}
        </div>
    )
}
