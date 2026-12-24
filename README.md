# TurfTime 

The API for TurfTime, a football turf booking app for Dhaka.

- Live API: https://turf-time-server.vercel.app
- Live website: https://turf-time-client.vercel.app


## The problem

Booking a turf usually means phone calls, and two teams can be given the same hour by mistake. TurfTime keeps every hour in one place, takes the payment online, and never sells the same hour twice.

## Roles and test logins

| Role | Email | Password | What they can do |
| --- | --- | --- | --- |
| Admin | admin@turftime.test | Admin123 | See all users, change roles, block users, see all bookings and payments |
| Turf owner | owner@turftime.test | Owner123 | Add, edit and delete own turfs, choose hourly slots, approve or decline bookings |
| Player | player@turftime.test | Player123 | Book and pay for an hour, cancel, write reviews |

Visitors can register as a player or a turf owner. Only an admin can make someone an admin.

## Features

- Register and log in with email and password, or with Google
- JWT login, with middleware that checks the token and the role on every private API
- Create, read, update and delete for turfs and reviews. The server checks who owns them
- Turf list with search, filter, sort and pagination
- Stripe payment in test mode, checked on the server before a booking is confirmed
- Booking status: Pending, Paid, Approved, Completed or Cancelled

## Tech used

Node.js, Express, MongoDB, Mongoose, JWT, bcrypt, Google sign in and Stripe.

## Where the login token is stored, and why

The JWT is stored in an `httpOnly` cookie. JavaScript on the page cannot read this cookie, so a harmful script cannot copy the token. The token holds only the user's id and expires after 7 days. The role is read from the database on every request, so a blocked user is stopped at once.

## One design decision

**The database itself stops double booking.** The bookings collection has a unique index on turf, date and hour. If two players book the same hour at the same moment, MongoDB saves one and refuses the other. I chose this because a check in the code alone can miss two requests that arrive together. An unpaid booking frees its hour after 15 minutes.

## Run it on your computer

```bash
npm install
cp .env.example .env
npm run seed
npm run dev
```

Fill in `.env` before the last two commands:

| Name | What it is |
| --- | --- |
| `PORT` | `5000` |
| `CLIENT_URL` | Address of the website |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | A long random text |
| `STRIPE_SECRET_KEY` | Stripe test secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |

## Conclusion

TurfTime shows a complete booking flow, from login to payment to approval, with every important rule checked on the server.

