const mongoose = require("mongoose");

// Money owed / paid for a booking (one booking can have several payments, e.g. deposit + balance).
const paymentSchema = new mongoose.Schema({
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, default: "" },
    status: { type: String, enum: ["pending", "paid", "refunded", "cancelled"], default: "pending" },
    legacyKey: { type: String, default: undefined }
}, { timestamps: true });

paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ legacyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Payment", paymentSchema);
