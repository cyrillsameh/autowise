// Fills an EMPTY database with starting data: categories, service types, demo cars and the admin account.
// Safe to run again: it only adds what is missing.   Usage: npm run seed
require("dotenv").config();
const crypto = require("crypto");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { SERVICES, CARS } = require("./config/defaults");
const { User, Category, Car, ServiceType } = require("./models");

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    return { salt, hash: crypto.scryptSync(password, salt, 64).toString("hex") };
}

(async () => {
    await connectDB();

    for (const [name, price] of Object.entries(SERVICES)) {
        await ServiceType.updateOne({ name }, { $setOnInsert: { name, price } }, { upsert: true });
    }

    for (const c of CARS) {
        const category = await Category.findOneAndUpdate({ name: c.type }, { $setOnInsert: { name: c.type } }, { upsert: true, returnDocument: "after" });
        await Car.updateOne({ id: c.id }, { $setOnInsert: { id: c.id, name: c.name, category: category._id, price: c.price, rent: c.rent, image: c.image } }, { upsert: true });
    }

    if (!(await User.exists({ role: "admin" }))) {
        const username = process.env.ADMIN_USERNAME || "admin";
        const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");
        await User.create(Object.assign({ username, role: "admin" }, hashPassword(password)));
        console.log("\n=== Admin account created ===");
        console.log("Username: " + username);
        console.log(process.env.ADMIN_PASSWORD ? "Password: (the ADMIN_PASSWORD you set)" : "Password: " + password + "   <- shown only once, save it\n");
    }

    console.log("Seed finished.");
    await mongoose.disconnect();
})().catch((e) => { console.error("Seed failed:", e.message); process.exit(1); });
