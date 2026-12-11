-- Run using psql after applying schema.sql and seed.sql.
-- 1. Look up the account record used by server-side login.
-- Look up by normalized email. The server verifies the password hash separately.
SELECT id, name, email
FROM users
WHERE email = lower('guest@example.invalid');

-- 2. Find the average number of nights in completed reservations.
SELECT round(avg(end_date - start_date), 2) AS average_nights
FROM reservations
WHERE cancelled_at IS NULL AND end_date <= CURRENT_DATE;

-- 3. Find listings in a city and include the mean rating.
SELECT p.title, p.city, p.cost_per_night, round(avg(review.rating), 2) AS average_rating
FROM properties p
LEFT JOIN reservations stay ON stay.property_id = p.id
LEFT JOIN property_reviews review ON review.reservation_id = stay.id
WHERE p.active AND lower(p.city) = lower('Halifax')
GROUP BY p.id
ORDER BY p.cost_per_night, p.title;

-- 4. Rank cities by completed stays.
SELECT p.city, p.province, count(*) AS stays
FROM reservations stay
JOIN properties p ON p.id = stay.property_id
WHERE stay.cancelled_at IS NULL AND stay.end_date <= CURRENT_DATE
GROUP BY p.city, p.province
ORDER BY stays DESC, p.city;

-- 5. List one guest's reservations alongside the corresponding listing and review.
SELECT p.title, stay.start_date, stay.end_date, review.rating
FROM reservations stay
JOIN users guest ON guest.id = stay.guest_id
JOIN properties p ON p.id = stay.property_id
LEFT JOIN property_reviews review ON review.reservation_id = stay.id
WHERE guest.email = 'guest@example.invalid'
ORDER BY stay.start_date DESC, stay.id DESC;
