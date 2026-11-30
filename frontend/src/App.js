import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import './App.css';
import FlightBooking from './components/FlightBooking';
import Flightselect from './Flightselect';
import LoginPage from './LoginPage';
import Navbar from './components/Navbar';
import FlightDetails from './components/FlightDetails';
import SeatSelection from './components/SeatSelection';
import Confirmation from './components/Confirmation';
import Profile from './components/Profile';
import ProfileDetails from './components/ProfileDetails';
import Trips from './components/Trips';
import CheckIn from './components/CheckIn';
import ReviewForm from './components/ReviewForm'
import Reviews from './components/Review';
import Admin from './components/Admin';
import FlightStatus from './components/FlightStatus';
import { RequireRole } from './auth';

const App = () => (
    <Router>
        <AppContent />
    </Router>
);

const AppContent = () => {
    const location = useLocation();
    const hideNavbarPaths = ['/Profile', '/ProfileDetails', '/Trips' , '/CheckIn' , '/RR' , '/Reviews_Ratings' , '/Admin' , '/FlightStatus'].map(path => path.toLowerCase());
    const currentPath = location.pathname.replace(/\/+$/, '').toLowerCase();
    const hideNavbar = hideNavbarPaths.includes(currentPath);

    return (
        <div>
            {!hideNavbar && <Navbar />}
            <Routes>
                <Route exact path="/" element={<FlightBooking />} />
                <Route exact path="/FlightSelect" element={<Flightselect />} />
                <Route exact path="/login" element={<LoginPage />} />
                <Route exact path="/FlightDetails" element={<RequireRole role="passenger"><FlightDetails /></RequireRole>} />
                <Route exact path="/SeatSelection" element={<RequireRole role="passenger"><SeatSelection /></RequireRole>} />
                <Route exact path="/Confirmation" element={<RequireRole role="passenger"><Confirmation /></RequireRole>} />
                <Route exact path="/Profile" element={<RequireRole role="passenger"><Profile /></RequireRole>} />
                <Route exact path="/ProfileDetails" element={<RequireRole role="passenger"><ProfileDetails /></RequireRole>} />
                <Route exact path="/Trips" element={<RequireRole role="passenger"><Trips /></RequireRole>} />
                <Route exact path='/CheckIn' element={<CheckIn/>} />
                <Route exact path='/RR' element={<ReviewForm/>} />
                <Route exact path='/Reviews_Ratings' element={<Reviews/>} />
                <Route exact path='/Admin' element={<RequireRole role="admin"><Admin/></RequireRole>} />
                <Route exact path='/FlightStatus' element={<FlightStatus/>} />
            </Routes>
        </div>
    );
};

export default App;
