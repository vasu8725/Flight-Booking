import React, { useState, useEffect } from 'react';
import leftArrow from './Left arrow.png';
import '../profile.css';
import { useNavigate } from 'react-router-dom';
import { api, getSession, setSession } from '../api';

const ProfileDetails = () => {
  const navigate = useNavigate();
  const [profileData, setProfileData] = useState({
    name: '',
    username: '',
    phoneNumber: '',
    email: ''
  });
  const [isEditable, setIsEditable] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = () => {
    api('/api/passengers/me')
      .then(data => {
        const { name, username, contact, email } = data;
        setProfileData({ name: name || '', username: username || '', phoneNumber: contact || '', email: email || '' });
      })
      .catch(error => {
        console.error('Error fetching the profile data:', error);
      });
  };

  const handleBack = () => {
    navigate('/Profile');
  };

  const toggleEdit = () => {
    if (isEditable) {
      // The username identifies the account (bookings reference it) so it is never sent for update
      api('/api/passengers/me', {
        method: 'PUT',
        body: { name: profileData.name, contact: profileData.phoneNumber, email: profileData.email },
      })
        .then(data => {
          const session = getSession();
          if (session) setSession({ ...session, user: { ...session.user, name: data.name, email: data.email } });
          setUpdateMessage('Profile updated successfully!');
          setTimeout(() => setUpdateMessage(''), 3000);
        })
        .catch(error => {
          console.error('Error updating the profile:', error);
          setUpdateMessage(`Failed to update profile: ${error.message}`);
          setTimeout(() => setUpdateMessage(''), 3000);
        });
    }
    setIsEditable(!isEditable);
  };

  const handleUsernameClick = () => {
    if (isEditable) {
      setUpdateMessage('Username cannot be editable');
      setTimeout(() => setUpdateMessage(''), 3000); 
    }
  };

  return (
    <div className='outerDiv'>
      <div className='container_1'>
        <div className="profile-details" id="profile-details">
          <div className="profile-header">
            <button id="back-to-main-btn-p" className="back">
              <img src={leftArrow} alt="Left Arrow" onClick={handleBack} />
            </button>
            <h1>Profile Details</h1>
          </div>
          <div className="details">
            <div className="detail-item">
              <label htmlFor="profile-name">Name:</label>
              <input 
                type="text" 
                id="profile-name" 
                placeholder='Name' 
                value={profileData.name} 
                onChange={(e) => setProfileData({...profileData, name: e.target.value})}
                required 
                readOnly={!isEditable} 
              />
            </div>
            <div className="detail-item">
              <label htmlFor="profile-username">Username:</label>
              <input 
                type="text" 
                id="profile-username" 
                placeholder='Username' 
                value={profileData.username} 
                onClick={handleUsernameClick}
                readOnly
              />
            </div>
            <div className="detail-item">
              <label htmlFor="profile-mobile">Phone Number:</label>
              <input 
                type="text" 
                id="profile-mobile" 
                placeholder='Phone Number' 
                value={profileData.phoneNumber} 
                onChange={(e) => setProfileData({...profileData, phoneNumber: e.target.value})}
                required 
                readOnly={!isEditable} 
              />
            </div>
            <div className="detail-item">
              <label htmlFor="profile-email">Email:</label>
              <input 
                type="email" 
                id="profile-email" 
                placeholder="Email ID" 
                value={profileData.email} 
                onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                required 
                readOnly={!isEditable} 
              />
            </div>
            {updateMessage && <p className="update-message">{updateMessage}</p>}
            <button 
              id="save-profile-btn" 
              className="save" 
              onClick={toggleEdit}
            >
              {isEditable ? 'Update Profile' : 'Edit Profile'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileDetails;
