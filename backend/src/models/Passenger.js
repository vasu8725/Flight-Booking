const mongoose = require('mongoose');

const PassengerSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },
        hashedPassword: { type: String, required: true },
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        contact: { type: String, required: true, trim: true }
    },
    { timestamps: true }
);

PassengerSchema.set('toJSON', {
    transform: (_doc, ret) => {
        delete ret.hashedPassword;
        delete ret.__v;
        return ret;
    }
});

module.exports = mongoose.model('Passenger', PassengerSchema);
