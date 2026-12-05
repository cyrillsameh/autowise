require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { User, Category, Car, Client, Booking, Payment, ServiceType, ServiceAppointment, Notification, Favorite, IdDocument } = require("./models");

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;


/* ---------- validation helpers ---------- */
class HttpError extends Error {
    constructor(status, msg) {
        super(msg);
        this.status = status;
    }
}

const bad = (msg) => new HttpError(400, msg);

function text(v, field, max = 80) {
    const s = String(v == null ? "" : v).trim();
    if (!s || s.length > max) {
        throw bad(`${field} is required (max ${max} characters)`);
    }
    return s;
}

function phone(v) {
    const s = text(v, "phone", 20);
    if (s.length < 5 || !/^[0-9+\-\s()]+$/.test(s)) {
        throw bad("phone is not valid");
    }
    return s;
}

function date(v, field) {
    const s = String(v || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(new Date(s))) {
        throw bad(`${field} must look like 2026-12-31`);
    }
    return s;
}

function amount(v, field) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0 || n > 1e9) {
        throw bad(`${field} must be a positive number`);
    }
    return Math.round(n);
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PURCHASE_STATUS = { pending: "Pending approval", confirmed: "Approved", completed: "Approved", rejected: "Rejected", cancelled: "Cancelled" };
const KIND_LABEL = { rental: "Rental", test_drive: "Test drive", purchase: "Purchase", service: "Service" };

// Cars: the website expects { id, name, type, price, rent, image }
const carOut = (c, sold = false, reserved = false) => ({ id: c.id, name: c.name, type: c.category ? c.category.name : "", price: c.price, rent: c.rent, image: c.image, sold, reserved });

async function getCar(id) {
    const car = await Car.findOne({ id: Number(id) }).populate("category", "name").lean();

    if (!car) {
        throw new HttpError(404, "Car not found");
    }

    return car;
}

// Bookings and service appointments are shown to the website as one list of "records"
function recordOut(x, isService) {
    let kind, car, detail;

    if (isService) {
        kind = "service"; car = x.vehicle; detail = x.serviceName;
    } else {
        kind = x.kind; car = x.carName;
        detail = x.kind === "rental" ? `${x.startDate} to ${x.endDate}` : x.kind === "test_drive" ? x.time : `${x.paymentMethod}${x.paperworkDate ? " · paperwork on " + x.paperworkDate : ""}`;
    }

    const purchase = !isService && x.kind === "purchase";

    return {
        kind: KIND_LABEL[kind],
        car,
        detail: detail || "",
        date: x.date,
        amount: isService ? x.price : x.amount,
        username: x.user && x.user.username ? x.user.username : undefined,
        status: purchase ? PURCHASE_STATUS[x.status] || x.status : undefined,   // only purchases need approval
        note: purchase && x.decisionNote ? x.decisionNote : undefined,
        createdAt: x.createdAt
    };
}

function who(req, b) {
    const u = req.user;

    // Customers are always saved under their own account.
    // Staff and admin can enter the client's details.
    if (u.role === "customer") {
        return { name: u.name, phone: u.phone, userId: u.id };
    }

    return { name: text(b.name, "name"), phone: phone(b.phone), userId: null };
}

async function findClient(w) {
    const set = w.userId ? { user: w.userId } : {};

    return Client.findOneAndUpdate(
        { phone: w.phone },
        Object.assign({ $setOnInsert: { name: w.name } }, Object.keys(set).length ? { $set: set } : {}),
        { upsert: true, returnDocument: "after" }
    );
}

async function notify(userId, title, message) {
    if (userId) {
        await Notification.create({ user: userId, title, message });
    }
}

// Saves one booking (+ its payment if money is involved) and answers in the same shape as before.
async function saveBooking(w, data, paymentMethod) {
    const client = await findClient(w);
    const booking = await Booking.create(Object.assign({ client: client._id, user: w.userId }, data));

    if (data.kind !== "test_drive") {
        await Payment.create({ booking: booking._id, amount: data.amount, method: paymentMethod || "pay on pickup" });
    }

    await notify(w.userId, KIND_LABEL[data.kind] + " booked", `${data.carName} - ${data.date}`);

    return { record: recordOut(booking, false), client: { name: client.name, phone: client.phone }, bookingId: booking._id };
}

/* ---------- async route wrapper ---------- */
const route = (fn) => (req, res) => {
    Promise.resolve()
        .then(() => fn(req, res))
        .catch((e) => {
            if (e instanceof HttpError) {
                return res.status(e.status).json({ error: e.message });
            }

            if (e && e.code === 11000) {
                return res.status(409).json({ error: "That username or record already exists" });
            }

            console.error(e);
            return res.status(500).json({ error: "Server error" });
        });
};

/* ---------- middleware ---------- */
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (req.path.startsWith("/api")) {
        res.setHeader("Cache-Control", "no-store");
    }

    next();
});

if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);   // Render / Railway sit behind a proxy; needed for real client IPs and Secure cookies
}

/* CORS: only the websites listed in CORS_ORIGIN (comma separated) may call the API from a browser */
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
const CROSS_SITE = ALLOWED_ORIGINS.length > 0;

app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        res.setHeader("Vary", "Origin");
    }

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

app.use(express.json());

/* Uploaded car photos are served by the API; the website itself is the React app in /client */
app.use("/uploads", express.static(path.join(__dirname, "public", "uploads")));

/* ---------- health check (public) ---------- */
function health(req, res) {
    const ok = mongoose.connection.readyState === 1;

    res.status(ok ? 200 : 503).json({
        status: ok ? "ok" : "unavailable",
        database: ok ? "connected" : "disconnected",
        uptimeSeconds: Math.round(process.uptime())
    });
}

app.get("/api/health", health);
app.get("/api/v1/health", health);

/* ---------- accounts and login ---------- */
const SESSION_MS = 8 * 60 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;

const sessions = new Map();
const attempts = new Map();

function hashPassword(password, salt) {
    salt = salt || crypto.randomBytes(16).toString("hex");

    return {
        salt,
        hash: crypto.scryptSync(password, salt, 64).toString("hex")
    };
}

function checkPassword(password, rec) {
    const a = Buffer.from(hashPassword(password, rec.salt).hash);
    const b = Buffer.from(rec.hash);

    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const DUMMY = hashPassword(crypto.randomBytes(8).toString("hex"));

function currentUser(req) {
    const m = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([a-f0-9]{64})/);
    const s = m && sessions.get(m[1]);

    if (!s) {
        return null;
    }

    if (s.expires < Date.now()) {
        sessions.delete(m[1]);
        return null;
    }

    return Object.assign({ token: m[1] }, s);
}

const requireRole = (...roles) => (req, res, next) => {
    const s = currentUser(req);

    if (!s) {
        return res.status(401).json({ error: "Login required" });
    }

    if (!roles.includes(s.role)) {
        return res.status(403).json({ error: "You do not have permission to do this" });
    }

    req.user = s;
    next();
};

// Same website and API -> Strict. Website on another domain (CORS_ORIGIN set) -> the cookie must be SameSite=None + Secure.
const cookie = (value, maxAge) =>
    `sid=${value}; HttpOnly; Path=/; Max-Age=${maxAge}` +
    (CROSS_SITE ? "; SameSite=None; Secure" : "; SameSite=Strict" + (process.env.NODE_ENV === "production" ? "; Secure" : ""));

function startSession(res, user) {
    const info = {
        username: user.username,
        role: user.role,
        name: user.name || user.username,
        phone: user.phone || ""
    };

    const token = crypto.randomBytes(32).toString("hex");

    sessions.set(
        token,
        Object.assign({ expires: Date.now() + SESSION_MS, id: user._id }, info)
    );

    res.setHeader("Set-Cookie", cookie(token, SESSION_MS / 1000));

    return info;
}

app.get("/api/v1/auth/me", (req, res) => {
    const s = currentUser(req);

    res.json(
        s
            ? {
                role: s.role,
                username: s.username,
                name: s.name,
                phone: s.phone
            }
            : { role: null }
    );
});

app.post("/api/v1/auth/login", route(async (req, res) => {
    const a = attempts.get(req.ip);

    if (a && Date.now() - a.first < LOCK_MS && a.count >= MAX_FAILS) {
        throw new HttpError(429, "Too many failed attempts. Try again in 15 minutes.");
    }

    const b = req.body || {};
    let user = null;

    if (typeof b.username === "string") {
        const username = b.username.trim();

        user = await User.findOne({
            username: { $regex: `^${escapeRegex(username)}$`, $options: "i" }
        }).lean();
    }

    const okPass =
        typeof b.password === "string" &&
        b.password.length <= 200 &&
        checkPassword(b.password, user || DUMMY);

    if (!user || !okPass) {
        if (!a || Date.now() - a.first >= LOCK_MS) {
            attempts.set(req.ip, { count: 1, first: Date.now() });
        } else {
            a.count++;
        }

        throw new HttpError(401, "Wrong username or password");
    }

    attempts.delete(req.ip);
    res.json(startSession(res, user));
}));

app.post("/api/v1/auth/logout", (req, res) => {
    const s = currentUser(req);

    if (s) {
        sessions.delete(s.token);
    }

    res.setHeader("Set-Cookie", cookie("", 0));
    res.json({ role: null });
});

/* ---------- customer sign-up ---------- */
const signups = new Map();

app.post("/api/v1/auth/register", route(async (req, res) => {
    const recent = (signups.get(req.ip) || []).filter(
        (t) => Date.now() - t < 3600e3
    );

    if (recent.length >= 10) {
        throw new HttpError(429, "Too many sign-ups from this address. Try again later.");
    }

    const b = req.body || {};
    const name = text(b.name, "name", 60);
    const ph = phone(b.phone);
    const username = text(b.username, "username", 30);
    const password = String(b.password || "");

    if (name.length < 2) {
        throw bad("name is too short");
    }

    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
        throw bad("username must be 3 to 30 letters, numbers, dots, dashes or underscores");
    }

    if (password.length < 8 || password.length > 200) {
        throw bad("password must be 8 to 200 characters");
    }

    const existingUser = await User.findOne({
        username: { $regex: `^${escapeRegex(username)}$`, $options: "i" }
    }).lean();

    if (existingUser) {
        throw new HttpError(409, "That username is already taken");
    }

    recent.push(Date.now());
    signups.set(req.ip, recent);

    const user = Object.assign(
        { username, role: "customer", name, phone: ph },
        hashPassword(password)
    );

    const created = await User.create(user);

    res.status(201).json(startSession(res, created));
}));

/* Every API route below needs a login. */
app.use("/api/v1", requireRole("admin", "staff", "customer"));   // sets req.user for every route below

/* ---------- accounts (admin only) ---------- */
app.get("/api/v1/users", requireRole("admin"), route(async (req, res) => {
    const users = await User.find()
        .select("username role name phone -_id")
        .lean();

    res.json(
        users.map((u) => ({
            username: u.username,
            role: u.role,
            name: u.name || "",
            phone: u.phone || ""
        }))
    );
}));

app.post("/api/v1/users", requireRole("admin"), route(async (req, res) => {
    const b = req.body || {};
    const username = text(b.username, "username", 30);
    const password = String(b.password || "");

    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
        throw bad("username must be 3 to 30 letters, numbers, dots, dashes or underscores");
    }

    if (password.length < 8 || password.length > 200) {
        throw bad("password must be 8 to 200 characters");
    }

    const existingUser = await User.findOne({
        username: { $regex: `^${escapeRegex(username)}$`, $options: "i" }
    }).lean();

    if (existingUser) {
        throw new HttpError(409, "That username is already taken");
    }

    await User.create(
        Object.assign(
            { username, role: "staff" },
            hashPassword(password)
        )
    );

    res.status(201).json({ username, role: "staff" });
}));

app.delete("/api/v1/users/:username", requireRole("admin"), route(async (req, res) => {
    const user = await User.findOne({ username: req.params.username });

    if (!user) {
        throw new HttpError(404, "User not found");
    }

    if (user.role === "admin") {
        throw bad("The admin account cannot be removed");
    }

    await User.deleteOne({ _id: user._id });
    await Notification.deleteMany({ user: user._id });
    await Favorite.deleteMany({ user: user._id });

    for (const [token, s] of sessions) {
        if (s.username === user.username) {
            sessions.delete(token);
        }
    }

    res.json({ deleted: user.username });
}));

/* ---------- cars ---------- */
function pageOf(req, defLimit = 12) {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || defLimit));

    return { page, limit, skip: (page - 1) * limit };
}

const pageOut = (items, total, p) => ({ items, total, page: p.page, limit: p.limit, pages: Math.max(1, Math.ceil(total / p.limit)) });

app.get("/api/v1/categories", route(async (req, res) => {
    const list = await Category.find().sort({ name: 1 }).lean();

    res.json(list.map((c) => c.name));
}));

app.get("/api/v1/service-types", route(async (req, res) => {
    const list = await ServiceType.find().sort({ price: 1 }).lean();

    res.json(list.map((t) => ({ name: t.name, price: t.price })));
}));

// GET /cars?page=1&limit=12&q=bmw&type=SUV&minPrice=&maxPrice=&sort=price_asc
app.get("/api/v1/cars", route(async (req, res) => {
    const p = pageOf(req);
    const filter = {};
    const q = String(req.query.q || "").trim().slice(0, 60);

    if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };

    if (req.query.type) {
        const cat = await Category.findOne({ name: String(req.query.type) }).lean();
        filter.category = cat ? cat._id : null;
    }

    const min = Number(req.query.minPrice), max = Number(req.query.maxPrice);

    if (Number.isFinite(min) || Number.isFinite(max)) {
        filter.price = {};
        if (Number.isFinite(min) && req.query.minPrice !== "") filter.price.$gte = min;
        if (Number.isFinite(max) && req.query.maxPrice !== "") filter.price.$lte = max;
        if (!Object.keys(filter.price).length) delete filter.price;
    }

    const sorts = { price_asc: { price: 1 }, price_desc: { price: -1 }, name: { name: 1 }, newest: { id: -1 } };
    const sort = sorts[req.query.sort] || { id: 1 };

    const [cars, total, soldIds, reservedIds] = await Promise.all([
        Car.find(filter).populate("category", "name").sort(sort).skip(p.skip).limit(p.limit).lean(),
        Car.countDocuments(filter),
        Booking.distinct("car", { kind: "purchase", status: { $in: ["confirmed", "completed"] } }),
        Booking.distinct("car", { kind: "purchase", status: "pending" })
    ]);

    const sold = new Set(soldIds.map(String)), reserved = new Set(reservedIds.map(String));

    res.json(pageOut(cars.map((c) => carOut(c, sold.has(String(c._id)), reserved.has(String(c._id)))), total, p));
}));

app.post("/api/v1/cars", requireRole("admin"), route(async (req, res) => {
    const b = req.body || {};
    const image = b.image ? String(b.image) : "";

    if (image && !/^(images|uploads)\/[\w.\-]+$/.test(image)) {
        throw bad("image must be an uploaded file");
    }

    const typeName = text(b.type, "type", 30);
    const category = await Category.findOneAndUpdate(
        { name: typeName },
        { $setOnInsert: { name: typeName } },
        { upsert: true, returnDocument: "after" }
    );

    const lastCar = await Car.findOne().sort({ id: -1 }).select("id").lean();

    const car = await Car.create({
        id: lastCar ? lastCar.id + 1 : 1,
        name: text(b.name, "name"),
        category: category._id,
        price: amount(b.price, "price"),
        rent: amount(b.rent, "rent"),
        image
    });

    res.status(201).json(carOut(Object.assign(car.toObject(), { category })));
}));

app.delete("/api/v1/cars/:id", requireRole("admin"), route(async (req, res) => {
    const car = await getCar(req.params.id);

    await Car.deleteOne({ id: car.id });
    await Favorite.deleteMany({ car: car._id });   // old bookings keep the car's name, so history is not lost

    if (car.image && car.image.startsWith("uploads/")) {
        const anotherCarUsesImage = await Car.exists({ image: car.image });

        if (!anotherCarUsesImage) {
            fs.unlink(
                path.join(__dirname, "public", car.image),
                () => {}
            );
        }
    }

    res.json({ deleted: car.id });
}));

/* ---------- clients (staff and admin) ---------- */
// GET /clients?page=1&limit=10&q=text&kind=Rental
app.get("/api/v1/clients", requireRole("admin", "staff"), route(async (req, res) => {
    const p = pageOf(req, 10);
    const filter = {};
    const q = String(req.query.q || "").trim().slice(0, 60);

    if (q) {
        const rx = { $regex: escapeRegex(q), $options: "i" };
        filter.$or = [{ name: rx }, { phone: rx }];
    }

    const kinds = { Rental: "rental", "Test drive": "test_drive", Purchase: "purchase" };
    const kind = String(req.query.kind || "");

    if (kind === "Service") {
        filter._id = { $in: await ServiceAppointment.distinct("client") };
    } else if (kinds[kind]) {
        filter._id = { $in: await Booking.distinct("client", { kind: kinds[kind] }) };
    }

    const [clients, total] = await Promise.all([
        Client.find(filter).sort({ name: 1 }).skip(p.skip).limit(p.limit).lean(),
        Client.countDocuments(filter)
    ]);

    const ids = clients.map((c) => c._id);

    const [bookings, appointments] = await Promise.all([
        Booking.find({ client: { $in: ids } }).populate("user", "username").lean(),
        ServiceAppointment.find({ client: { $in: ids } }).populate("user", "username").lean()
    ]);

    const byClient = new Map();

    const add = (x, isService) => {
        const k = String(x.client);
        if (!byClient.has(k)) byClient.set(k, []);
        byClient.get(k).push(recordOut(x, isService));
    };

    bookings.forEach((x) => add(x, false));
    appointments.forEach((x) => add(x, true));

    res.json(pageOut(clients.map((c) => ({
        phone: c.phone,
        name: c.name,
        records: (byClient.get(String(c._id)) || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    })), total, p));
}));

/* ---------- dashboard numbers (staff and admin) ---------- */
app.get("/api/v1/stats", requireRole("admin", "staff"), route(async (req, res) => {
    const live = { status: { $nin: ["cancelled", "rejected"] } };

    const [cars, clients, users, pendingPurchases, bookings, appointments, byKind, bookingMonths, serviceMonths, topCars, byCategory] = await Promise.all([
        Car.countDocuments(), Client.countDocuments(), User.countDocuments(), Booking.countDocuments({ kind: "purchase", status: "pending" }),
        Booking.countDocuments(live), ServiceAppointment.countDocuments(live),
        Booking.aggregate([{ $match: live }, { $group: { _id: "$kind", count: { $sum: 1 }, revenue: { $sum: { $cond: [{ $and: [{ $eq: ["$kind", "purchase"] }, { $eq: ["$status", "pending"] }] }, 0, "$amount"] } } } }]),
        Booking.aggregate([{ $match: live }, { $group: { _id: { $substrCP: ["$date", 0, 7] }, revenue: { $sum: { $cond: [{ $and: [{ $eq: ["$kind", "purchase"] }, { $eq: ["$status", "pending"] }] }, 0, "$amount"] } }, count: { $sum: 1 } } }]),
        ServiceAppointment.aggregate([{ $match: live }, { $group: { _id: { $substrCP: ["$date", 0, 7] }, revenue: { $sum: "$price" }, count: { $sum: 1 } } }]),
        Booking.aggregate([{ $match: live }, { $group: { _id: "$carName", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 5 }]),
        Car.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }, { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "c" } }])
    ]);

    const months = new Map();

    for (const m of bookingMonths.concat(serviceMonths)) {
        const cur = months.get(m._id) || { month: m._id, revenue: 0, count: 0 };
        cur.revenue += m.revenue;
        cur.count += m.count;
        months.set(m._id, cur);
    }

    const serviceRevenue = serviceMonths.reduce((t, m) => t + m.revenue, 0);
    const kindRows = byKind.map((k) => ({ kind: KIND_LABEL[k._id], count: k.count, revenue: k.revenue }));

    if (appointments) kindRows.push({ kind: "Service", count: appointments, revenue: serviceRevenue });

    res.json({
        totals: {
            cars, clients, users, pendingPurchases,
            bookings: bookings + appointments,
            revenue: kindRows.reduce((t, k) => t + k.revenue, 0)
        },
        byKind: kindRows,
        monthly: [...months.values()].filter((m) => /^\d{4}-\d{2}$/.test(m.month)).sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
        topCars: topCars.map((c) => ({ car: c._id, count: c.count })),
        carsByCategory: byCategory.map((c) => ({ category: c.c[0] ? c.c[0].name : "Other", count: c.count }))
    });
}));

/* ---------- a customer's own bookings ---------- */
app.get("/api/v1/my", requireRole("customer"), route(async (req, res) => {
    const [bookings, appointments] = await Promise.all([
        Booking.find({ user: req.user.id }).lean(),
        ServiceAppointment.find({ user: req.user.id }).lean()
    ]);

    const mine = bookings.map((x) => recordOut(x, false)).concat(appointments.map((x) => recordOut(x, true)));

    mine.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(mine);
}));

/* ---------- availability: one car can only be in one place at a time ---------- */
const active = { status: { $nin: ["cancelled", "rejected"] } };   // cancelled or rejected bookings free the car again
const todayStr = () => new Date().toISOString().slice(0, 10);
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const DRIVE_MINUTES = 30;                                   // a test drive takes the car for 30 minutes

// Two requests for the same car are handled one after the other, so both cannot pass the check at the same moment.
const carLocks = new Map();

async function withCarLock(key, fn) {
    const previous = carLocks.get(key) || Promise.resolve();
    let release;
    const mine = new Promise((r) => { release = r; });
    const chain = previous.then(() => mine);

    carLocks.set(key, chain);
    await previous;

    try {
        return await fn();
    } finally {
        release();
        if (carLocks.get(key) === chain) carLocks.delete(key);
    }
}

const taken = (msg) => new HttpError(409, msg);

async function assertNotSold(car) {
    const p = await Booking.findOne({ car: car._id, kind: "purchase", ...active }).lean();

    if (p) {
        throw taken(p.status === "pending" ? "This car is reserved: another purchase is waiting for the admin's approval" : "This car has already been sold");
    }
}

// a rental covers the days start .. end-1 (the return day is free for the next customer)
async function assertRentalFree(car, start, end) {
    await assertNotSold(car);

    const r = await Booking.findOne({ car: car._id, kind: "rental", ...active, startDate: { $lt: end }, endDate: { $gt: start } }).lean();

    if (r) throw taken(`This car is already rented from ${r.startDate} to ${r.endDate}. Choose other dates.`);

    const d = await Booking.findOne({ car: car._id, kind: "test_drive", ...active, date: { $gte: start, $lt: end } }).lean();

    if (d) throw taken(`A test drive is booked for this car on ${d.date} at ${d.time}. Choose other dates.`);
}

async function assertDriveFree(car, day, time) {
    await assertNotSold(car);

    const r = await Booking.findOne({ car: car._id, kind: "rental", ...active, startDate: { $lte: day }, endDate: { $gt: day } }).lean();

    if (r) throw taken(`This car is rented from ${r.startDate} to ${r.endDate}. Choose another day.`);

    const same = await Booking.find({ car: car._id, kind: "test_drive", ...active, date: day }).lean();

    if (same.some((x) => x.time && Math.abs(minutes(x.time) - minutes(time)) < DRIVE_MINUTES)) {
        throw taken("This time is already booked for a test drive. Choose another time.");
    }
}

async function assertPurchasable(car) {
    await assertNotSold(car);

    const r = await Booking.findOne({ car: car._id, kind: "rental", ...active, endDate: { $gte: todayStr() } }).lean();

    if (r) throw taken(`This car is booked for rental until ${r.endDate}, so it cannot be sold now.`);
}

// GET /cars/:id/availability  -> what is already taken, so the website can show it before the customer tries
app.get("/api/v1/cars/:id/availability", route(async (req, res) => {
    const car = await getCar(req.params.id);
    const t = todayStr();

    const [purchase, rentals, drives] = await Promise.all([
        Booking.findOne({ car: car._id, kind: "purchase", ...active }).lean(),
        Booking.find({ car: car._id, kind: "rental", ...active, endDate: { $gte: t } }).sort({ startDate: 1 }).lean(),
        Booking.find({ car: car._id, kind: "test_drive", ...active, date: { $gte: t } }).sort({ date: 1, time: 1 }).lean()
    ]);

    res.json({
        sold: !!purchase && purchase.status !== "pending",
        reserved: !!purchase && purchase.status === "pending",
        rentals: rentals.map((r) => ({ start: r.startDate, end: r.endDate })),
        testDrives: drives.map((d) => ({ date: d.date, time: d.time }))
    });
}));

/* ---------- bookings ---------- */
app.post("/api/v1/rentals", route(async (req, res) => {
    const b = req.body || {};
    const car = await getCar(b.carId);

    const start = date(b.start, "start");
    const end = date(b.end, "end");
    const days = Math.round(
        (new Date(end) - new Date(start)) / 864e5
    );

    if (days < 1 || days > 90) {
        throw bad("A rental must be between 1 and 90 days");
    }

    if (start < todayStr()) {
        throw bad("The pick-up date cannot be in the past");
    }

    let total = days * car.rent;

    if (days >= 7) {
        total = Math.round(total * 0.9);
    }

    const w = who(req, b);

    res.status(201).json(await withCarLock(car.id, async () => {
        await assertRentalFree(car, start, end);

        return saveBooking(w, {
            kind: "rental", car: car._id, carName: car.name,
            date: start, startDate: start, endDate: end, days, amount: total
        });
    }));
}));

app.post("/api/v1/test-drives", route(async (req, res) => {
    const b = req.body || {};
    const car = await getCar(b.carId);

    const when = date(b.date, "date");
    const time = text(b.time, "time", 5);

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw bad("time must look like 13:00");
    }

    if (when < todayStr()) {
        throw bad("The date cannot be in the past");
    }

    const w = who(req, b);

    res.status(201).json(await withCarLock(car.id, async () => {
        await assertDriveFree(car, when, time);

        return saveBooking(w, {
            kind: "test_drive", car: car._id, carName: car.name,
            date: when, time, amount: 0
        });
    }));
}));

/* ---------- buying a car: paperwork date + ID card photo + admin approval ---------- */

// Step 1: the buyer uploads a photo of the ID card (raw image bytes). It stays private.
app.post(
    "/api/v1/id-documents",
    express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
    route(async (req, res) => {
        if (!Buffer.isBuffer(req.body) || !req.body.length) {
            throw bad("Choose a JPG, PNG or WebP photo of the ID card (max 5 MB)");
        }

        const ext = imageType(req.body);

        if (!ext) {
            throw bad("That file is not a valid JPG, PNG or WebP image");
        }

        if (await IdDocument.countDocuments({ owner: req.user.id, attached: false }) >= 5) {
            throw new HttpError(429, "Too many unused ID photos. Finish a purchase first.");
        }

        const doc = await IdDocument.create({
            owner: req.user.id,
            contentType: ext === "jpg" ? "image/jpeg" : "image/" + ext,
            size: req.body.length,
            data: req.body
        });

        res.status(201).json({ id: doc._id });
    })
);

// Step 2: the purchase itself. It waits for the admin ("pending") and the car is reserved meanwhile.
app.post("/api/v1/purchases", route(async (req, res) => {
    const b = req.body || {};
    const car = await getCar(b.carId);
    const pay = text(b.payment, "payment", 40);
    const paperwork = date(b.paperworkDate, "paperworkDate");

    if (paperwork < todayStr()) {
        throw bad("The paperwork date cannot be in the past");
    }

    if (paperwork > new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10)) {
        throw bad("Choose a paperwork date within the next 90 days");
    }

    const doc = mongoose.isValidObjectId(b.idDocumentId)
        ? await IdDocument.findOne({ _id: b.idDocumentId, owner: req.user.id, attached: false })
        : null;

    if (!doc) {
        throw bad("Upload a photo of the ID card first");
    }

    const w = who(req, b);

    const result = await withCarLock(car.id, async () => {
        await assertPurchasable(car);

        const saved = await saveBooking(w, {
            kind: "purchase", car: car._id, carName: car.name, status: "pending",
            date: todayStr(), paperworkDate: paperwork, paymentMethod: pay, amount: car.price
        }, pay);

        await IdDocument.updateOne({ _id: doc._id }, { booking: saved.bookingId, attached: true });

        return saved;
    });

    res.status(201).json(result);
}));

const PURCHASE_FILTERS = { pending: ["pending"], approved: ["confirmed", "completed"], rejected: ["rejected"] };

// GET /purchases?status=pending|approved|rejected&page=1  (admin): the approvals list
app.get("/api/v1/purchases", requireRole("admin"), route(async (req, res) => {
    const p = pageOf(req, 10);
    const statuses = PURCHASE_FILTERS[req.query.status] || PURCHASE_FILTERS.pending;
    const filter = { kind: "purchase", status: { $in: statuses } };

    const [list, total] = await Promise.all([
        Booking.find(filter).populate("client", "name phone").populate("user", "username").sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
        Booking.countDocuments(filter)
    ]);

    const withPhoto = new Set((await IdDocument.distinct("booking", { booking: { $in: list.map((x) => x._id) } })).map(String));

    res.json(pageOut(list.map((x) => ({
        id: x._id,
        car: x.carName,
        clientName: x.client ? x.client.name : "",
        clientPhone: x.client ? x.client.phone : "",
        username: x.user ? x.user.username : "",
        amount: x.amount,
        paymentMethod: x.paymentMethod || "",
        paperworkDate: x.paperworkDate || "",
        status: PURCHASE_STATUS[x.status] || x.status,
        note: x.decisionNote || "",
        hasIdPhoto: withPhoto.has(String(x._id)),
        createdAt: x.createdAt
    })), total, p));
}));

// POST /purchases/:id/decision  { decision: "approve" | "reject", note }  (admin)
app.post("/api/v1/purchases/:id/decision", requireRole("admin"), route(async (req, res) => {
    const b = req.body || {};

    if (!mongoose.isValidObjectId(req.params.id)) throw bad("invalid id");
    if (b.decision !== "approve" && b.decision !== "reject") throw bad('decision must be "approve" or "reject"');

    const note = b.note ? String(b.note).replace(/[<>]/g, "").trim().slice(0, 200) : "";
    const approve = b.decision === "approve";

    // only a purchase that is still waiting can be decided, and only once
    const booking = await Booking.findOneAndUpdate(
        { _id: req.params.id, kind: "purchase", status: "pending" },
        { $set: { status: approve ? "confirmed" : "rejected", decisionNote: note, decidedBy: req.user.id, decidedAt: new Date() } },
        { returnDocument: "after" }
    );

    if (!booking) {
        if (await Booking.exists({ _id: req.params.id, kind: "purchase" })) throw new HttpError(409, "This purchase was already decided");
        throw new HttpError(404, "Purchase not found");
    }

    if (!approve) {
        await Payment.updateMany({ booking: booking._id }, { status: "cancelled" });   // the car is free again
    }

    await notify(
        booking.user,
        approve ? "Purchase approved" : "Purchase rejected",
        approve ? `Your purchase of ${booking.carName} was approved. Please come on ${booking.paperworkDate} with your ID to finish the paperwork.`
            : `Your purchase of ${booking.carName} was rejected.${note ? " Reason: " + note : ""}`
    );

    res.json({ id: booking._id, status: PURCHASE_STATUS[booking.status] });
}));

// GET /purchases/:id/id-photo : only the admin and the buyer himself may look at the ID card
app.get("/api/v1/purchases/:id/id-photo", route(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw bad("invalid id");

    const booking = await Booking.findOne({ _id: req.params.id, kind: "purchase" }).lean();

    if (!booking) throw new HttpError(404, "Purchase not found");

    const owner = booking.user && String(booking.user) === String(req.user.id);

    if (req.user.role !== "admin" && !owner) {
        throw new HttpError(403, "You do not have permission to do this");
    }

    const doc = await IdDocument.findOne({ booking: booking._id });

    if (!doc) throw new HttpError(404, "No ID photo was uploaded for this purchase");

    res.setHeader("Content-Type", doc.contentType);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(doc.data);
}));

app.post("/api/v1/services", route(async (req, res) => {
    const b = req.body || {};
    const type = text(b.type, "type", 40);
    const serviceType = await ServiceType.findOne({ name: type }).lean();

    if (!serviceType) {
        throw bad("Unknown service type");
    }

    const w = who(req, b);
    const client = await findClient(w);

    const appointment = await ServiceAppointment.create({
        client: client._id, user: w.userId, serviceType: serviceType._id, serviceName: serviceType.name,
        vehicle: text(b.car, "car"), date: date(b.date, "date"), price: serviceType.price
    });

    await notify(w.userId, "Service booked", `${serviceType.name} - ${appointment.date}`);

    res.status(201).json({ record: recordOut(appointment, true), client: { name: client.name, phone: client.phone } });
}));

/* ---------- notifications and favourites (the logged-in user's own) ---------- */
app.get("/api/v1/notifications", route(async (req, res) => {
    const list = await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();

    res.json(list.map((n) => ({ id: n._id, title: n.title, message: n.message, read: n.read, createdAt: n.createdAt })));
}));

app.post("/api/v1/notifications/:id/read", route(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw bad("invalid id");

    const r = await Notification.updateOne({ _id: req.params.id, user: req.user.id }, { read: true });

    if (!r.matchedCount) throw new HttpError(404, "Notification not found");

    res.json({ read: true });
}));

app.get("/api/v1/favorites", route(async (req, res) => {
    const list = await Favorite.find({ user: req.user.id }).populate("car", "id").lean();

    res.json(list.filter((f) => f.car).map((f) => f.car.id));
}));

app.put("/api/v1/favorites/:carId", route(async (req, res) => {
    const car = await getCar(req.params.carId);

    await Favorite.updateOne({ user: req.user.id, car: car._id }, { $setOnInsert: { user: req.user.id, car: car._id } }, { upsert: true });

    res.json({ favorite: car.id });
}));

app.delete("/api/v1/favorites/:carId", route(async (req, res) => {
    const car = await getCar(req.params.carId);

    await Favorite.deleteOne({ user: req.user.id, car: car._id });

    res.json({ removed: car.id });
}));

/* ---------- car photo upload (admin only) ---------- */
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");

function imageType(b) {
    if (b.length > 12) {
        if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
            return "jpg";
        }

        if (
            b.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            )
        ) {
            return "png";
        }

        if (
            b.subarray(0, 4).toString() === "RIFF" &&
            b.subarray(8, 12).toString() === "WEBP"
        ) {
            return "webp";
        }
    }

    return null;
}

app.post(
    "/api/v1/uploads",
    requireRole("admin"),
    express.raw({
        type: ["image/jpeg", "image/png", "image/webp"],
        limit: "5mb"
    }),
    route((req, res) => {
        if (!Buffer.isBuffer(req.body) || !req.body.length) {
            throw bad("Choose a JPG, PNG or WebP image (max 5 MB)");
        }

        const ext = imageType(req.body);

        if (!ext) {
            throw bad("That file is not a valid JPG, PNG or WebP image");
        }

        fs.mkdirSync(UPLOAD_DIR, { recursive: true });

        const name = crypto.randomBytes(8).toString("hex") + "." + ext;

        fs.writeFileSync(path.join(UPLOAD_DIR, name), req.body);

        res.status(201).json({ path: "uploads/" + name });
    })
);

/* ---------- the website (built React app), only when `npm run build` was run in /client ---------- */
const DIST = path.join(__dirname, "client", "dist");

if (fs.existsSync(path.join(DIST, "index.html"))) {
    app.use(express.static(DIST));
    app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.sendFile(path.join(DIST, "index.html")));
}

/* ---------- errors ---------- */
app.use("/api", (req, res) => {
    res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
    console.error(err);

    res.status(err.status || 500).json({
        error:
            err.type === "entity.too.large"
                ? "Image is too large (max 5 MB)"
                : "Invalid request"
    });
});

/* ---------- start server after MongoDB connects ---------- */
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

connectDB()
    .then(async () => {
        // purchases made before the approval step existed have no paperwork date: treat them as already approved
        const old = await Booking.updateMany({ kind: "purchase", status: "pending", paperworkDate: { $exists: false } }, { status: "confirmed" });
        if (old.modifiedCount) console.log(`${old.modifiedCount} older purchase(s) marked as approved`);
    })
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Kestrel Motors running at http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    });
<<<<<<< HEAD






    
=======
>>>>>>> 9af84a10e46fc4bd4ce6d6d3ac6351e0dccbf4d5
