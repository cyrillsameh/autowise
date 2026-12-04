# Kestrel Motors

A car dealership website built with Node.js, Express, and MongoDB.

## Installation and Setup

1. Install Node.js: https://nodejs.org
2. Open the project folder in the terminal.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a `.env` file in the project root with:

   ```env
   PORT=3000
   MONGODB_URI=your_mongodb_connection_string
   ```

5. Start the server:

   ```bash
   npm start
   ```

6. Open http://localhost:3000 in your browser.

MongoDB must be accessible using the connection string in `.env`.

## User Roles and Permissions

| Role | Account Creation | Permissions |
|---|---|---|
| Customer | Self-registration from the login page | Browse cars, rent, buy, book test drives and services, view own bookings |
| Staff | Created by Admin | Customer operations and view the client database |
| Admin | Existing administrator account | Staff permissions, manage user accounts, add/delete cars, and upload car photos |

Customers' bookings are saved under their own account name and phone number.

## Authentication and Security

- Passwords are stored as salted scrypt hashes.
- Login sessions are managed by the server.
- API routes require authentication, except public authentication routes.
- Only Admin can manage user accounts and car inventory.
- Admin accounts cannot be deleted through the user management API.

## Car Photos

- Admin can upload car photos from the dashboard.
- Supported formats: JPG, PNG, and WebP.
- Maximum upload size: 5 MB.
- Uploaded images are stored in `public/uploads/`.
- Images are removed automatically when a deleted car no longer uses them.

## Database (MongoDB, 10 collections)
users, categories, cars, clients, bookings, payments, service_types (servicetypes),
service_appointments (serviceappointments), notifications, favorites.

Relations: category 1-N cars - client 1-N bookings - car 1-N bookings - booking 1-N payments -
client 1-N service appointments - user 1-N notifications - users N-N cars (favorites).

- `npm run seed`     fills an empty database (service types, demo cars, admin account). Safe to repeat.
- `npm run migrate`  one-time conversion from the old layout (records inside clients). Makes backups
  (clients_backup_old, cars_backup_old) first and is safe to run twice.

New API routes: GET /api/notifications, POST /api/notifications/:id/read,
GET/PUT/DELETE /api/favorites/:carId.
