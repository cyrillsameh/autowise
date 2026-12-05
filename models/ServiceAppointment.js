const mongoose = require("mongoose");

// A maintenance appointment for a client's own vehicle.
const appointmentSchema = new mongoose.Schema({
    client: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    serviceType: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceType", required: true },
    serviceName: { type: String, required: true },
    vehicle: { type: String, required: true },
    date: { type: String, required: true },
    status: { type: String, enum: ["pending", "confirmed", "cancelled", "completed"], default: "pending" },
    price: { type: Number, required: true, min: 0 },
    legacyKey: { type: String, default: undefined }
}, { timestamps: true });

appointmentSchema.index({ client: 1, createdAt: -1 });
appointmentSchema.index({ user: 1, createdAt: -1 });
appointmentSchema.index({ date: 1, status: 1 });
appointmentSchema.index({ legacyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("ServiceAppointment", appointmentSchema);
