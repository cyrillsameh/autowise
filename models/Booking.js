const mongoose = require("mongoose");

// Rental, test drive or purchase of a car. One client has many bookings; one car has many bookings.
const bookingSchema = new mongoose.Schema({
    kind: { type: String, enum: ["rental", "test_drive", "purchase"], required: true },
    status: { type: String, enum: ["pending", "confirmed", "rejected", "cancelled", "completed"], default: "pending" },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },   // set when a logged-in customer booked
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", default: null },
    carName: { type: String, required: true },          // kept even if the car is deleted later
    date: { type: String, required: true },             // booking date (YYYY-MM-DD)
    startDate: String,                                  // rental only
    endDate: String,                                    // rental only
    days: Number,                                       // rental only
    time: String,                                       // test drive only
    paymentMethod: String,                              // purchase only
    paperworkDate: String,                              // purchase only: the day the buyer comes to finish the paperwork
    decisionNote: String,                               // purchase only: the admin's reason / note
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: Date,
    amount: { type: Number, required: true, min: 0 },
    legacyKey: { type: String, default: undefined }     // used once by migrate.js so it can be re-run safely
}, { timestamps: true });

bookingSchema.index({ client: 1, createdAt: -1 });
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ car: 1, kind: 1, startDate: 1 });
bookingSchema.index({ legacyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Booking", bookingSchema);
