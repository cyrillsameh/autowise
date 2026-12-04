// ONE-TIME conversion of the old database layout (clients.records[] and cars.type text) to the new
// collections.  Run:  node migrate.js
//  - makes backup copies first:  clients_backup_old, cars_backup_old
//  - it is safe to run twice (nothing is duplicated)
//  - it never deletes users or cars
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { SERVICES } = require("./config/defaults");
const { User, Category, Car, Client, Booking, Payment, ServiceType, ServiceAppointment } = require("./models");

const KINDS = { "Rental": "rental", "Test drive": "test_drive", "Purchase": "purchase" };

async function backup(db, from, to) {
    const exists = (await db.listCollections({ name: to }).toArray()).length > 0;
    if (exists) return console.log(`Backup ${to} already exists, keeping it.`);
    if (!(await db.listCollections({ name: from }).toArray()).length) return;
    await db.collection(from).aggregate([{ $match: {} }, { $out: to }]).toArray();
    console.log(`Backup created: ${to}`);
}

async function main() {
    await connectDB();
    const db = mongoose.connection.db;

    await backup(db, "clients", "clients_backup_old");
    await backup(db, "cars", "cars_backup_old");

    // 1. service types
    for (const [name, price] of Object.entries(SERVICES)) {
        await ServiceType.updateOne({ name }, { $setOnInsert: { name, price } }, { upsert: true });
    }
    const serviceTypes = new Map((await ServiceType.find().lean()).map((s) => [s.name, s]));

    // 2. categories: the old cars had a plain text "type"
    const rawCars = db.collection("cars");
    const types = (await rawCars.distinct("type")).filter(Boolean);
    for (const name of types) {
        const cat = await Category.findOneAndUpdate({ name }, { $setOnInsert: { name } }, { upsert: true, returnDocument: "after" });
        const r = await rawCars.updateMany({ type: name, category: { $exists: false } }, { $set: { category: cat._id } });
        if (r.modifiedCount) console.log(`Category "${name}": linked ${r.modifiedCount} car(s)`);
    }
    const noCategory = await rawCars.countDocuments({ category: { $exists: false } });
    if (noCategory) {
        const cat = await Category.findOneAndUpdate({ name: "Other" }, { $setOnInsert: { name: "Other" } }, { upsert: true, returnDocument: "after" });
        await rawCars.updateMany({ category: { $exists: false } }, { $set: { category: cat._id } });
        console.log(`${noCategory} car(s) had no type, put in "Other"`);
    }

    // 3. clients' embedded records -> bookings / payments / service appointments
    const cars = await Car.find().lean();
    const carByName = new Map(cars.map((c) => [c.name, c]));
    const rawClients = db.collection("clients");
    const old = await rawClients.find({ records: { $exists: true } }).toArray();
    let nb = 0, ns = 0, np = 0;

    for (const oc of old) {
        const records = Array.isArray(oc.records) ? oc.records : [];
        let clientUser = null;

        for (let i = 0; i < records.length; i++) {
            const r = records[i];
            const key = `${oc.phone}#${i}`;
            const when = r.createdAt ? new Date(r.createdAt) : new Date();
            const user = r.username ? await User.findOne({ username: r.username }).lean() : null;
            if (user) clientUser = user._id;
            const stamps = { createdAt: when, updatedAt: when };

            if (r.kind === "Service") {
                const st = serviceTypes.get(r.detail) || [...serviceTypes.values()][0];
                await ServiceAppointment.updateOne({ legacyKey: key }, { $setOnInsert: Object.assign({
                    client: oc._id, user: user ? user._id : null,
                    serviceType: st._id, serviceName: r.detail || st.name, vehicle: r.car || "Unknown",
                    date: r.date, price: r.amount || 0
                }, stamps) }, { upsert: true, timestamps: false });
                ns++;
                continue;
            }

            const kind = KINDS[r.kind];
            if (!kind) { console.log(`Skipped unknown record kind "${r.kind}" for ${oc.phone}`); continue; }
            const car = carByName.get(r.car);
            const b = { legacyKey: key, kind, client: oc._id, user: user ? user._id : null, car: car ? car._id : null,
                carName: r.car || "Unknown", date: r.date, amount: r.amount || 0 };
            if (kind === "rental") {
                const m = /(\d{4}-\d{2}-\d{2})\D+(\d{4}-\d{2}-\d{2})/.exec(r.detail || "");
                if (m) { b.startDate = m[1]; b.endDate = m[2]; b.days = Math.round((new Date(m[2]) - new Date(m[1])) / 864e5); }
            }
            if (kind === "test_drive") b.time = r.detail;
            if (kind === "purchase") b.paymentMethod = r.detail;

            const booking = await Booking.findOneAndUpdate({ legacyKey: key }, { $setOnInsert: Object.assign(b, stamps) }, { upsert: true, returnDocument: "after", timestamps: false });
            nb++;
            if (kind !== "test_drive") {
                await Payment.updateOne({ legacyKey: key }, { $setOnInsert: Object.assign({
                    booking: booking._id, amount: b.amount,
                    method: kind === "purchase" ? (r.detail || "") : "pay on pickup", status: "pending"
                }, stamps) }, { upsert: true, timestamps: false });
                np++;
            }
        }

        // all children exist -> now it is safe to drop the embedded array
        const update = { $unset: { records: "" } };
        if (clientUser) update.$set = { user: clientUser };
        await rawClients.updateOne({ _id: oc._id }, update);
    }

    // 4. make sure all indexes exist
    for (const M of [User, Category, Car, Client, Booking, Payment, ServiceType, ServiceAppointment, require("./models/Notification"), require("./models/Favorite")]) await M.syncIndexes();

    console.log(`\nDone. Clients converted: ${old.length}, bookings: ${nb}, payments: ${np}, service appointments: ${ns}`);
    console.log("Old data is kept in clients_backup_old and cars_backup_old (you can delete them from Atlas when you are happy).");
    await mongoose.disconnect();
}

main().catch((e) => { console.error("Migration failed:", e.message); process.exit(1); });
