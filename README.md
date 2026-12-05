# Autowise Motors

Car dealership web app: buy, rent, test drive and service. Node.js + Express + MongoDB API, React (Vite) website.

```
server.js, models/, config/   the API  (/api/v1/...)
client/                       the React website
migrate.js, seed.js           database scripts
```

## Run it on your computer

1. Install Node.js (https://nodejs.org)
2. Copy `.env.example` to `.env` and put your MongoDB connection string in `MONGODB_URI`
3. In this folder:  `npm install`
4. First time only, on an empty database:  `npm run seed`   (service types, demo cars, admin account)
   If you still have the OLD layout (records inside clients):  `npm run migrate`
5. Start the API:  `npm start`   (http://localhost:3000)
6. In a second terminal start the website:
   ```
   cd client
   npm install
   npm run dev
   ```
   Open http://localhost:5173

**One-terminal alternative:** `npm run build` (builds the website into `client/dist`), then `npm start`
and open http://localhost:3000. The API serves the built website itself.

## Roles

| Role     | Gets an account by            | Can do |
|----------|-------------------------------|--------|
| Customer | "Create account" on the login page | browse, buy, rent, test drive, book service, see "My bookings" |
| Staff    | created by the admin          | everything a customer can + Dashboard and Clients |
| Admin    | created by `npm run seed`     | everything + add/delete cars (with photos), create/remove staff |

The server checks the role on every request; hiding a menu item in the website is only for convenience.

Admin password: `seed` prints a random one once. To choose it: set `ADMIN_PASSWORD` in `.env` before seeding.

## API (all under /api/v1, JSON, cookie login)

| Method | Path | Who |
|---|---|---|
| GET | /api/health | public (also /api/v1/health) |
| POST | /auth/register, /auth/login, /auth/logout; GET /auth/me | public |
| GET | /cars?page&limit&q&type&minPrice&maxPrice&sort | any user |
| POST / DELETE | /cars, /cars/:id | admin |
| POST | /uploads (raw image) | admin |
| GET | /categories, /service-types | any user |
| POST | /purchases, /rentals, /test-drives, /services | any user |
| GET | /my | customer |
| GET | /clients?page&limit&q&kind | staff, admin |
| GET | /stats | staff, admin |
| GET / POST / DELETE | /users, /users/:username | admin |
| GET / POST | /notifications, /notifications/:id/read | any user |
| GET / PUT / DELETE | /favorites, /favorites/:carId | any user |

Errors are JSON `{ "error": "message" }` with the right status code (400, 401, 403, 404, 409, 429).

## Booking rules (no double booking)
- **Rental:** a car cannot be rented for dates that overlap another active rental. The return day is free, so the next customer can pick it up that day.
- **Test drive:** each one holds the car for 30 minutes; two test drives of the same car less than 30 minutes apart are refused. A car that is rented on that day cannot be test driven.
- **Purchase:** a sold car cannot be bought, rented or test driven again, and a car with an upcoming rental cannot be sold.
- Dates in the past are refused. Bookings with status `cancelled` free the car again (change `status` in the `bookings` collection).
- Two customers clicking at the same moment are handled one after the other, so only one wins. (This lock lives in the server's memory, which is correct for one server instance.)
- The website shows booked periods, greys out taken test-drive times and marks sold cars. `GET /api/v1/cars/:id/availability` gives the same information.

## Database (MongoDB, 10 collections)
users, categories, cars, clients, bookings, payments, servicetypes, serviceappointments, notifications, favorites.

category 1-N cars - client 1-N bookings - car 1-N bookings - booking 1-N payments -
client 1-N service appointments - user 1-N notifications - users N-N cars (favorites).

## Putting the website and the API on different domains (e.g. Vercel + Render)
- API (.env / host settings): `CORS_ORIGIN=https://your-site.vercel.app`, `NODE_ENV=production`
- Website (Vercel setting): `VITE_API_URL=https://your-api.onrender.com`, root directory `client`, build `npm run build`
- Login cookies then become `SameSite=None; Secure`, which requires HTTPS on both.
- Car photos uploaded by the admin are stored on the API server's disk; many free hosts erase that disk on
  restart. A cloud image service (Cloudinary) is the planned fix.
