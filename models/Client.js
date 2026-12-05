const mongoose = require("mongoose");

// A person who books with us. `user` is set when they also have a login (customer account).
const clientSchema = new mongoose.Schema({
    phone: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true });

module.exports = mongoose.model("Client", clientSchema);
