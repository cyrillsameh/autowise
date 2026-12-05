const mongoose = require("mongoose");

const serviceTypeSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true, trim: true },
    price: { type: Number, required: true, min: 0 }
}, { timestamps: true });

module.exports = mongoose.model("ServiceType", serviceTypeSchema);
