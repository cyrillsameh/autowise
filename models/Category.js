const mongoose = require("mongoose");

// One category has many cars (Sedan, SUV, Electric, ...)
const categorySchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true, trim: true }
}, { timestamps: true });

module.exports = mongoose.model("Category", categorySchema);
