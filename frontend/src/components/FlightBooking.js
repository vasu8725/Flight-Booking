import { api } from '../api';
import React, { useState , useEffect} from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faArrowRightArrowLeft } from '@fortawesome/free-solid-svg-icons';
import CustomSelect from './CustomSelect';
import { useNavigate } from 'react-router-dom';

const FlightBooking = () => {
    const [from, setFrom] = useState('Select a City');
    const [to, setTo] = useState('Select a City');
    const [showFromOptions, setShowFromOptions] = useState(false);
    const [showToOptions, setShowToOptions] = useState(false);
    const [ways, setWays] = useState('oneway');
    const [fromSearch, setFromSearch] = useState('');
    const [toSearch, setToSearch] = useState('');
    const [departDate, setDepartDate] = useState('');
    const [returnDate, setReturnDate] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [cities, setCities] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchCities = async () => {
            try {
                const data = await api('/api/airports');
                setCities(data.map(airport => airport.city));
            } catch (error) {
                console.error('Error fetching cities:', error);
                setErrorMessage('There was an error fetching the city data. Please try again later.');
            }
        };

        fetchCities();
    }, []);

    const filteredFromCities = cities.filter(city => city.toLowerCase().includes(fromSearch.toLowerCase()));
    const filteredToCities = cities.filter(city => city.toLowerCase().includes(toSearch.toLowerCase()));
    
    const handleSubmit = (e) => {
        e.preventDefault();
        if (from === 'Select a City' || to === 'Select a City' || !departDate || !ways || (ways === 'roundtrip' && !returnDate)) {
            setErrorMessage("Please fill in all the required fields !!");
            return;
        }
        api('/api/flights/search', { query: { from, to, startDate: departDate, endDate: returnDate, tripType: ways } })
            .then((data) => {
                localStorage.setItem('flightSearchResults', JSON.stringify(data));
                navigate('/Flightselect');
            })
            .catch((error) => setErrorMessage(error.message || 'There was an error fetching the flight data. Please try again later.'));
    };

    return (
        <div className="flight-booking">
            <div className="heading">
                <h1>Flight Booking</h1>
            </div>
            <div className="main-box">
                <div className="upper-part">
                    <div className="trips">
                        <FontAwesomeIcon icon={faArrowRight} />
                        <select id="ways" value={ways} onChange={(e) => setWays(e.target.value)}>
                            <option value="oneway">One way</option>
                            <option value="roundtrip">Round trip</option>
                        </select>
                    </div>
                </div>
                <form id="form" onSubmit={handleSubmit}>
                    <div className="lower-part-1">
                        <CustomSelect
                            label="From"
                            selected={from}
                            setSelected={setFrom}
                            showOptions={showFromOptions}
                            setShowOptions={setShowFromOptions}
                            search={fromSearch}
                            setSearch={setFromSearch}
                            filteredCities={filteredFromCities}
                        />
                        <FontAwesomeIcon icon={faArrowRightArrowLeft} className="double-arrow" />
                        <CustomSelect
                            label="To"
                            selected={to}
                            setSelected={setTo}
                            showOptions={showToOptions}
                            setShowOptions={setShowToOptions}
                            search={toSearch}
                            setSearch={setToSearch}
                            filteredCities={filteredToCities}
                        />
                    </div>
                    <div className="date-box">
                        <span className="date-label">Travel Date :</span>
                        <input
                            type="date"
                            className="date-field"
                            value={departDate}
                            onChange={(e) => setDepartDate(e.target.value)}
                        />
                        {ways === 'roundtrip' && (
                            <>
                                <span className="date-label">Return Date :</span>
                                <input
                                    type="date"
                                    className="date-field"
                                    value={returnDate}
                                    min={departDate}
                                    onChange={(e) => setReturnDate(e.target.value)}
                                />
                            </>
                        )}
                    </div>
                    {errorMessage && <div className="error-message">{errorMessage}</div>}
                    <button type="submit" className="search-button">Search Flight</button>
                </form>
            </div>
        </div>
    );
};

export default FlightBooking;
