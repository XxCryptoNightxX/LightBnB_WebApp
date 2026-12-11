INSERT INTO users (name, email, password_hash) VALUES
  ('Sample host', 'host@example.invalid', '!disabled'),
  ('Sample guest', 'guest@example.invalid', '!disabled')
ON CONFLICT (email) DO NOTHING;

INSERT INTO properties (
  owner_id, title, description, thumbnail_photo_url, cost_per_night,
  number_of_bedrooms, number_of_bathrooms, parking_spaces, country, street, city, province, post_code
)
SELECT u.id, listing.title, listing.description, listing.photo, listing.price,
       listing.beds, listing.baths, listing.parking, 'Canada', listing.street,
       listing.city, listing.province, listing.post_code
FROM users u CROSS JOIN (VALUES
  ('Harbour House', 'A light-filled place for a quiet weekend, with space for dinner in.', 'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&w=900', 18200, 2, 1, 1, '12 Harbour Lane', 'Halifax', 'Nova Scotia', 'B3H 1Y1'),
  ('Mountain Hideaway', 'A comfortable home base for an early start on the trails.', 'https://images.pexels.com/photos/2086676/pexels-photo-2086676.jpeg?auto=compress&w=900', 23600, 3, 2, 2, '28 Alpine Way', 'Canmore', 'Alberta', 'T1W 1P4'),
  ('Garden Retreat', 'A bright retreat with a kitchen for easy meals and a place to unwind.', 'https://images.pexels.com/photos/2098443/pexels-photo-2098443.jpeg?auto=compress&w=900', 14900, 1, 1, 1, '9 Garden Walk', 'Victoria', 'British Columbia', 'V8V 1K1'),
  ('Orchard and Lake Cottage',
    'Start the day with breakfast outside before heading for the lake. There is room in the kitchen for orchard finds, and parking for a car loaded with beach gear.',
    '/images/destinations/kelowna-cottage.webp', 19800, 2, 1, 2, '18 Orchard Walk', 'Kelowna', 'British Columbia', 'V1Y 1A1'),
  ('Canal Corner Flat',
    'A dining table by the window doubles as a desk on work trips. Pick up something to cook in the Glebe, then take an evening walk along the Rideau Canal.',
    '/images/destinations/ottawa-apartment.webp', 15600, 1, 1, 0, '24 Canal Walk', 'Ottawa', 'Ontario', 'K1S 1A1'),
  ('Battery Rowhouse',
    'Pull up a chair by the bay window with a mug of tea and watch the street wake up. Spend the day walking the harbour and climbing toward Signal Hill.',
    '/images/destinations/st-johns-townhouse.webp', 17100, 2, 1, 0, '16 Lantern Row', 'St. John''s', 'Newfoundland and Labrador', 'A1A 1A1'),
  ('Old Town Reading Loft',
    'Pick up pastries before a walk through the old city, then come back to tall windows and a sofa with room to spread out a book. Cook a simple supper in the loft kitchen.',
    '/images/destinations/quebec-city-suite.webp', 18900, 1, 1, 0, '15 Reading Walk', 'Quebec City', 'Quebec', 'G1R 1A1'),
  ('Seawall Window Suite',
    'Settle into an airy living room after a ride along the seawall. Make coffee in the kitchen, open the windows, and plan the day at the dining table.',
    '/images/destinations/vancouver-suite.webp', 21200, 1, 1, 0, '27 Shorewalk Lane', 'Vancouver', 'British Columbia', 'V6G 1A1'),
  ('West End Window Loft',
    'Big windows light up the sofa and the table where you can unpack takeout or catch up on work. Make an evening of a favourite restaurant, a small gallery, or a streetcar ride across town.',
    '/images/destinations/toronto-condo.webp', 22800, 1, 1, 0, '42 West Window Lane', 'Toronto', 'Ontario', 'M6J 1A1'),
  ('Cedarline Cabin',
    'Come back from a beach walk to a pocket of evergreens and a place to hang wet jackets. Make dinner at the cabin and listen to the rain on the roof.',
    '/images/destinations/tofino-cabin.webp', 26400, 2, 1, 1, '29 Cedarline Trail', 'Tofino', 'British Columbia', 'V0R 2Z0'),
  ('Mile End Brick Loft',
    'Exposed brick and a long table make this a good place to linger over bagels. Browse the shops in Mile End, then come back to the loft to cook or sort through the day''s finds.',
    '/images/destinations/montreal-loft.webp', 20900, 2, 1, 0, '32 Workshop Lane', 'Montreal', 'Quebec', 'H2T 1A1')
) AS listing(title, description, photo, price, beds, baths, parking, street, city, province, post_code)
WHERE u.email = 'host@example.invalid'
  AND NOT EXISTS (SELECT 1 FROM properties p WHERE p.owner_id = u.id AND p.title = listing.title);

WITH past AS (
  INSERT INTO reservations (property_id, guest_id, start_date, end_date, cost_per_night)
  SELECT p.id, u.id, CURRENT_DATE - 30, CURRENT_DATE - 27, p.cost_per_night
  FROM properties p
  JOIN users host ON host.id = p.owner_id AND host.email = 'host@example.invalid'
  JOIN users u ON u.email = 'guest@example.invalid'
  -- Keep the original three completed stays as fixtures for the SQL exercises.
  WHERE p.title IN ('Harbour House', 'Mountain Hideaway', 'Garden Retreat')
    AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.property_id = p.id AND r.guest_id = u.id)
  RETURNING id
)
INSERT INTO property_reviews (reservation_id, rating, message)
SELECT id, 5, 'A comfortable stay and a convenient base for a weekend away.' FROM past;
