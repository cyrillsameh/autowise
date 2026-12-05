const mongoose = require("mongoose");

// Photo of a buyer's ID card. Kept in the database (not in a public folder) and only served through a
// route that checks who is asking. A photo that is never attached to a purchase is deleted after 24 hours.
const idDocumentSchema = new mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },   // who uploaded it
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null, index: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
    attached: { type: Boolean, default: false }
}, { timestamps: true });

idDocumentSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { attached: false } });

module.exports = mongoose.model("IdDocument", idDocumentSchema);
