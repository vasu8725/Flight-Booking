const mongoose = require('mongoose');

const AdminSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },
        hashedPassword: { type: String, required: true }
    },
    { timestamps: true }
);

// Never leak password hashes through API responses
AdminSchema.set('toJSON', {
    transform: (_doc, ret) => {
        delete ret.hashedPassword;
        delete ret.__v;
        return ret;
    }
});

module.exports = mongoose.model('Admin', AdminSchema);
