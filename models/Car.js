const mongoose = require("mongoose");

const carSchema = new mongoose.Schema({
    id: { type: Number, required: true, unique: true },   // public number used by the website
    name: { type: String, required: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    price: { type: Number, required: true, min: 1 },
    rent: { type: Number, required: true, min: 1 },
    image: { type: String, default: "" }
}, { timestamps: true });

module.exports = mongoose.model("Car", carSchema);
