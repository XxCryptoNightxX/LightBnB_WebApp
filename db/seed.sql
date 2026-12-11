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
  ('Garden Retreat', 'A bright retreat with a kitchen for easy meals and a place to unwind.', 'https://images.pexels.com/photos/2098443/pexels-photo-2098443.jpeg?auto=compress&w=900', 14900, 1, 1, 1, '9 Garden Walk', 'Victoria', 'British Columbia', 'V8V 1K1')
) AS listing(title, description, photo, price, beds, baths, parking, street, city, province, post_code)
WHERE u.email = 'host@example.invalid'
  AND NOT EXISTS (SELECT 1 FROM properties p WHERE p.owner_id = u.id AND p.title = listing.title);

WITH past AS (
  INSERT INTO reservations (property_id, guest_id, start_date, end_date, cost_per_night)
  SELECT p.id, u.id, CURRENT_DATE - 30, CURRENT_DATE - 27, p.cost_per_night
  FROM properties p
  JOIN users host ON host.id = p.owner_id AND host.email = 'host@example.invalid'
  JOIN users u ON u.email = 'guest@example.invalid'
  WHERE NOT EXISTS (SELECT 1 FROM reservations r WHERE r.property_id = p.id AND r.guest_id = u.id)
  RETURNING id
)
INSERT INTO property_reviews (reservation_id, rating, message)
SELECT id, 5, 'A comfortable stay and a convenient base for a weekend away.' FROM past;
