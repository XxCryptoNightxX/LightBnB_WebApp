# LightBnB

![JavaScript](https://img.shields.io/badge/JavaScript-725900?style=flat-square&logo=javascript&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-316A32?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-414141?style=flat-square&logo=express&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=flat-square&logo=postgresql&logoColor=white) ![jQuery](https://img.shields.io/badge/jQuery-0769AD?style=flat-square&logo=jquery&logoColor=white) ![HTML](https://img.shields.io/badge/HTML-B63F24?style=flat-square&logo=html5&logoColor=white) ![CSS](https://img.shields.io/badge/CSS-2653A2?style=flat-square&logo=css&logoColor=white)

Build a vacation-rental app with PostgreSQL, Express, and jQuery. Start with four related tables and five SQL exercises, then use your queries in an app where a guest can find a stay, book it, and leave a rating after checkout.

![LightBnB search and seeded Canadian rental listings](docs/lightbnb-preview.png)

[Run locally](#run-locally) · [Build it step by step](#build-it-step-by-step) · [Test your work](#test-your-work)

## Run locally

You need Node.js 24+ and a running PostgreSQL server. Use a local role that can create a database and its tables. Replace `lightbnb` in the commands with your own role if needed.

```sh
git clone https://github.com/XxCryptoNightxX/LightBnB_WebApp.git
cd LightBnB_WebApp
npm ci
createdb -U lightbnb lightbnb
cp .env.example .env
```

On PowerShell, use `Copy-Item .env.example .env`. Edit `DATABASE_URL` with your local role, password, host, port, and database. URL-encode special characters in the password.

```sh
npm run db:setup
npm start
```

Open [LightBnB on port 3007](http://127.0.0.1:3007/). The seed adds three stays and can be run again without duplicating them. Create an account in the browser to host or book.

## Build it step by step

### 1. Trace a listing through the starter

Follow one listing from the jQuery browser request through the Express API into the original JSON-backed database module. Keep that separation when you replace JSON with PostgreSQL. [Official starter and project structure](https://github.com/lighthouse-labs/LightBnB_WebApp#readme)

**Checkpoint.** Locate the browser request and the server route that answers it.

### 2. Draw the relationships and create the tables

Add [the schema](db/schema.sql) with an identity key for each table and foreign keys for the relationships below. Use PostgreSQL `date` columns for stays and integer cents for money.

```mermaid
erDiagram
    USERS ||--o{ PROPERTIES : hosts
    USERS ||--o{ RESERVATIONS : books
    PROPERTIES ||--o{ RESERVATIONS : receives
    RESERVATIONS ||--o| PROPERTY_REVIEWS : earns
```

**Checkpoint.** PostgreSQL rejects a missing guest or listing and a checkout date on or before check-in.

### 3. Load seed data and work through five SQL questions

Load [the seed](db/seed.sql). Try each query before comparing with [the exercise file](db/exercises.sql).

| # | Query | Expected result from a fresh seed |
| --- | --- | --- |
| 1 | Find an account by normalized email | One sample guest |
| 2 | Calculate the average duration of completed stays | 3 nights |
| 3 | Find listings and ratings in Halifax | Harbour House, rated 5 |
| 4 | Rank cities by completed stays | Canmore, Halifax, and Victoria have one each |
| 5 | Find one guest’s reservations and ratings | Three completed stays with ratings |

```sh
psql -U lightbnb -h 127.0.0.1 -d lightbnb -v ON_ERROR_STOP=1 -f db/exercises.sql
```

### 4. Replace JSON with PostgreSQL

In [the data adapter](db/database.js), create a pool and pass query values separately from SQL. Start with `GET /api/properties`. Add city, price, and rating filters, then exclude bookings that overlap the requested dates. Allow checkout and check-in on the same day for consecutive reservations.

**Checkpoint.** Search Halifax with a $200 nightly maximum. The seeded result is Harbour House.

### 5. Add account and booking workflows

Connect [the account routes](routes/userRoutes.js) to user records. Verify password hashes in the server and take the owner or guest ID from the signed session. In [the API routes](routes/apiRoutes.js), validate submitted inputs. Lock the listing row before checking availability and creating the reservation. Save its nightly rate so the trip total stays consistent.

**Checkpoint.** Create two accounts. Publish from one and book from the other. Open **My trips** in each account to verify the reservation is visible only to the guest.

### 6. Connect the screens and verify the complete flow

Use [the request helper](public/javascript/network.js) and [jQuery client](public/javascript/index.js) to render search results, account forms, and trips. Try an empty search, an overlapping booking, and cancellation. Check that the cancelled dates become available again. A guest can leave one rating after a completed stay.

> [!TIP]
> The tests create a completed reservation so you can verify reviews without changing your development data.

## Test your work

Create a separate PostgreSQL test database and set `TEST_DATABASE_URL` in `.env` to its connection URL.

```sh
createdb -U lightbnb lightbnb_test
npm test
```

[The integration suite](test/lightbnb.test.js) creates an isolated schema and checks seeds, filters, accounts, concurrent bookings, cancellation, and ratings. It skips when `TEST_DATABASE_URL` is unset.

## Course sources

This guide reconstructs the coursework from the official starter and the shared sequence in the public references. The booking and review flows are implemented in this fork.

- [Lighthouse Labs LightBnB starter](https://github.com/lighthouse-labs/LightBnB_WebApp)
- [Natalia Yuzhakova’s LightBnB coursework](https://github.com/yuzhakova/LightBnB)
- [Ian Dodds’s LightBnB coursework](https://github.com/imdodds/LightBnB)
- [Andy Lindsay’s Web Immersive lectures](https://github.com/andydlindsay/lectures#web-immersive-lectures), especially Week 5 SQL and database design
