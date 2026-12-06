import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../Reviews&Ratings.css';
import { api } from '../api';

const Reviews = () => {
  const [overallRating, setOverallRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviews, setReviews] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api('/api/reviews')
      .then(data => {
        setOverallRating(Number(data.ratings.average).toFixed(2));
        setReviewCount(data.ratings.count);
        setReviews(data.reviews);
      })
      .catch(error => console.error('Error fetching reviews:', error));
  }, []);

  return (
    <div className="reviews-container">
      <div className='header_2'>
        <h2>Ratings & Reviews</h2>
      </div>
      <div className="overall">
        <div className="overall-rating">
          Overall Rating : {overallRating}
        </div>
        <div className="overall-review-count">
          Overall number of Reviews : {reviewCount}
        </div>
      </div>
      <div className="flightReviews">
        {reviews.map((review, index) => (
          <div className="review" key={index}>
            <div className="flight-id">
              Flight ID : {review.flightNumber}
            </div>
            <div className="rating_1">
              Rating : {review.rating}
            </div>
            <div className="comment">
              Review : {review.comment}
            </div>
          </div>
        ))}
      </div>
      <div className="go-back-row">
        <button className="go-back" onClick={() => navigate(-1)}>Go Back</button>
      </div>
    </div>
  );
};

export default Reviews;
