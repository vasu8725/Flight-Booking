import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlane } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import { clearSession } from '../api';
import { useSession } from '../auth';

const Navbar = () => {
    const session = useSession();
    const role = session?.user?.role;

    return (
        <div className="navbar-container">
            <div className="navbar">
                <div className="nav-left">
                    <div className="nav-name">
                        <p>Airlines</p>
                    </div>
                    <FontAwesomeIcon icon={faPlane} />
                </div>
                <div className="nav-right">
                    <Link to="/">Book Flights</Link>
                    <Link to="/FlightStatus">Flight Status</Link>
                    <Link to="/CheckIn">Check-in</Link>
                    <Link to="/Reviews_Ratings">Ratings & Reviews</Link>
                    <Link to="/RR">Submit Feedback</Link>
                    {role === 'admin' && <Link to="/Admin">Admin</Link>}
                    {role === 'passenger' && <Link to="/Profile">My Profile</Link>}
                    {session ? (
                        <a href="/login" onClick={(e) => { e.preventDefault(); clearSession(); }}>Logout</a>
                    ) : (
                        <Link to="/login">Login</Link>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Navbar;
