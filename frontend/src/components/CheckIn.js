import React, { useState } from 'react';
import '../CheckIn.css';
import CheckIn_Header from './CheckIn_Header';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

const CheckIn = () => {
  const [bookingId, setBookingId] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const handleBookFlights = () => {
    navigate(-1);
  };

  const handleCheckIn = () => {
    if (!bookingId) {
      setMessage('Please enter your Booking ID');
      return;
    }
    api(`/api/bookings/${encodeURIComponent(bookingId.trim())}/checkin`, { method: 'PUT' })
      .then(() => setMessage('Web Check-In Successful'))
      .catch(error => setMessage(error.message));
  };

  return (
    <div>
      <CheckIn_Header/>
      <div className="check-in">
        <label htmlFor="bookingId">Booking ID :</label>
        <input 
          type="text" 
          id="bookingId" 
          name="bookingId"
          value={bookingId}
          placeholder='Enter Your Booking ID'
          onChange={(e) => setBookingId(e.target.value)} 
          required
        /><br />
        {message && <p className="message_1">{message}</p>}
        <div className='gap_4'>
          <button onClick={handleCheckIn}>Check-In</button>
          <button onClick={handleBookFlights}>Go Back</button>
        </div>
      </div>
    </div>
  );
};

export default CheckIn;
