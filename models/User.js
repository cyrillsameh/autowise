const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, trim: true },
    role: { type: String, enum: ["admin", "staff", "customer"], required: true, index: true },
    salt: { type: String, required: true },
    hash: { type: String, required: true },
    name: { type: String, default: "" },
    phone: { type: String, default: "" }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
