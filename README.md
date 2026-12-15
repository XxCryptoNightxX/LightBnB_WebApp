# LightBnB

<!-- modernized-demo:start -->
## Try the modernized live demo

[**Open LightBnB →**](https://xxcryptonightxx.github.io/XxCryptoNightxX/lightbnb/) · [All eight demos](https://xxcryptonightxx.github.io/XxCryptoNightxX/) · [Demo source branch](https://github.com/XxCryptoNightxX/LightBnB_WebApp/tree/master)

A warm travel layout for exploring Canadian stays, with clearer search controls and listing cards.

- Filter stays by city, nightly price, rating, and travel dates.
- Continue as a demo guest to book a sample stay, manage trips, or host a listing.
- Review a completed sample trip and explore availability checks.

**Try it:** Search Halifax, choose future dates for Harbour House, and find the sample booking under My trips.

The hosted edition uses sample listings and browser storage. It makes no real reservation and requires no account or database setup.

The live edition includes the portfolio’s responsive styling and project switcher. These additions are applied by the [portfolio build](https://github.com/XxCryptoNightxX/XxCryptoNightxX/tree/main/demos); a source-only local checkout may look different. The existing setup guide below covers the source application.
<!-- modernized-screenshots:start -->
### Modernized demo screenshots

Captured from the live portfolio demo in December 2026 using sample/demo data. Click an image to open the app.

<a href="https://xxcryptonightxx.github.io/XxCryptoNightxX/lightbnb/"><img src="docs/modernized-demo-desktop.jpg" width="960" alt="LightBnB desktop Canadian stay listings with prices and booking controls"></a>

<details>
<summary>See the mobile layout</summary>

<a href="https://xxcryptonightxx.github.io/XxCryptoNightxX/lightbnb/"><img src="docs/modernized-demo-mobile.jpg" width="320" alt="LightBnB mobile listing card with a sample Canadian stay"></a>

</details>
<!-- modernized-screenshots:end -->

<!-- modernized-demo:end -->

![JavaScript](https://img.shields.io/badge/JavaScript-725900?style=flat-square&logo=javascript&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-316A32?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-414141?style=flat-square&logo=express&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=flat-square&logo=postgresql&logoColor=white) ![jQuery](https://img.shields.io/badge/jQuery-0769AD?style=flat-square&logo=jquery&logoColor=white) ![HTML](https://img.shields.io/badge/HTML-B63F24?style=flat-square&logo=html5&logoColor=white) ![CSS](https://img.shields.io/badge/CSS-2653A2?style=flat-square&logo=css&logoColor=white)

Build a vacation-rental app where guests can find, book, and review stays. Start with four related tables and five practice queries, then connect the database to the app.

![LightBnB search and seeded Canadian rental listings](docs/lightbnb-preview.png)

[Run locally](#run-locally) · [Build it step by step](#build-it-step-by-step) · [Test your work](#test-your-work)

## Case study

[![Open the live LightBnB demo. Search for Tofino, book Cedarline Cabin, and see the reservation in My trips.](docs/lightbnb-walkthrough.gif)](https://xxcryptonightxx.github.io/XxCryptoNightxX/lightbnb/)

I replaced the starter’s JSON data with PostgreSQL tables for listings, reservations, and reviews. Search combines location, price, rating, and dates, and the booking flow checks for overlapping reservations. The browser demo lets visitors try a sample booking with a demo guest account.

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

Open [LightBnB on port 3007](http://127.0.0.1:3007/). The demo has 11 stays across Canada. If you already have a database, run `npm run db:setup` to add the new listings alongside existing records. Create an account in the browser to host or book.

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

## Listing photos

The sample homes and their descriptions are fictional. The new listing photos are illustrative and served with the app under the [Unsplash License](https://unsplash.com/license).

| Destination | Photo credit |
| --- | --- |
| Tofino | [Karsten Winegeart](https://unsplash.com/photos/a-frame-cabin-in-the-woods-surrounded-by-tall-trees-bQcCWnVGnXY) |
| Kelowna | [Vasilis Karkalas](https://unsplash.com/photos/a-cabin-sits-on-the-shore-of-a-lake-surrounded-by-trees-QCsgrFMEIjQ) |
| Montreal | [Kai Damm-Jonas](https://unsplash.com/photos/loft-interior-with-exposed-brick-walls-and-modern-furniture-8o6Z2j1XX6U) |
| Quebec City | [Annie Spratt](https://unsplash.com/photos/cozy-living-room-with-loft-and-large-window-ac5ksdFJa0U) |
| Vancouver | [Nha Chill](https://unsplash.com/photos/a-bright-and-airy-living-room-with-modern-decor-ZuHIek5xn_I) |
| Toronto | [Jake Goossen](https://unsplash.com/photos/a-living-room-with-a-large-window-MM7nD2FjI3U) |
| Ottawa | [Sichen Xiang](https://unsplash.com/photos/a-room-with-a-table-and-a-potted-plant-lycf3rBFN3Q) |
| St. John's | [Zuoranyi](https://unsplash.com/photos/bright-living-room-with-large-windows-overlooking-street-5WR0q562X8Q) |
