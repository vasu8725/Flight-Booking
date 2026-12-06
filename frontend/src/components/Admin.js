import React from 'react';
import { useNavigate } from 'react-router-dom';
import Admin1 from './Admin1';
import Admin2 from './Admin2';
import leftArrow from './Left arrow.png';
import '../admin.css';

const Admin = () => {
    const navigate = useNavigate();

    return (
        <div>
            <div className="header_4">
                <button className="back_4" onClick={() => navigate('/')} aria-label="Back to home" title="Back to home">
                    <img src={leftArrow} alt="" />
                </button>
                <h1>Flight Booking System Admin</h1>
            </div>
            <Admin1 />
            <Admin2 />
        </div>
    );
};

export default Admin;
