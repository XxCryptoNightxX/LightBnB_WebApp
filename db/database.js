const { Pool } = require('pg');

const ratings = `LEFT JOIN LATERAL (
  SELECT round(avg(review.rating), 1)::float AS average_rating
  FROM property_reviews review
  JOIN reservations stay ON stay.id = review.reservation_id
  WHERE stay.property_id = p.id
) scores ON true`;

function createDatabase(pool = new Pool({ connectionString: process.env.DATABASE_URL })) {
  const query = (sql, values) => pool.query(sql, values).then(result => result.rows);
  const first = (sql, values) => query(sql, values).then(rows => rows[0]);

  return {
    getUserWithEmail: email => first('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]),
    getUserWithId: id => first('SELECT id, name, email FROM users WHERE id = $1', [id]),
    addUser: (name, email, passwordHash) => first(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id, name, email',
      [name, email, passwordHash]
    ),

    getAllProperties({ city = '', minimum = 0, maximum = 10000000, rating = 0, start = null, end = null } = {}) {
      return query(`
        SELECT p.id, p.title, p.description, p.thumbnail_photo_url, p.city, p.province, p.country,
          p.cost_per_night, p.number_of_bedrooms, p.number_of_bathrooms, p.parking_spaces,
          scores.average_rating
        FROM properties p
        ${ratings}
        WHERE p.active
          AND strpos(lower(p.city), lower($1)) > 0
          AND p.cost_per_night BETWEEN $2 AND $3
          AND ($4 = 0 OR scores.average_rating >= $4)
          AND ($5::date IS NULL OR NOT EXISTS (
            SELECT 1 FROM reservations booked
            WHERE booked.property_id = p.id AND booked.cancelled_at IS NULL
              AND booked.start_date < $6::date AND booked.end_date > $5::date
          ))
        ORDER BY p.id DESC LIMIT 20`, [city, minimum, maximum, rating, start, end]);
    },

    addProperty(ownerId, property) {
      return first(`
        INSERT INTO properties (owner_id, title, description, thumbnail_photo_url, cost_per_night,
          number_of_bedrooms, number_of_bathrooms, parking_spaces, country, street, city, province, post_code)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING id, title`, [
        ownerId, property.title, property.description, property.photo, property.cost,
        property.bedrooms, property.bathrooms, property.parking, property.country, property.street,
        property.city, property.province, property.postCode,
      ]);
    },

    getAllReservations(guestId) {
      return query(`
        SELECT stay.id, p.title, p.city, stay.start_date::text, stay.end_date::text, stay.cost_per_night,
          stay.end_date - stay.start_date AS nights,
          CASE WHEN stay.cancelled_at IS NOT NULL THEN 'Cancelled'
            WHEN stay.end_date <= CURRENT_DATE THEN 'Completed'
            WHEN stay.start_date < CURRENT_DATE THEN 'In progress'
            ELSE 'Upcoming' END AS status,
          (stay.cancelled_at IS NULL AND stay.end_date <= CURRENT_DATE AND review.id IS NULL) AS can_review
        FROM reservations stay
        JOIN properties p ON p.id = stay.property_id
        LEFT JOIN property_reviews review ON review.reservation_id = stay.id
        WHERE stay.guest_id = $1 ORDER BY stay.start_date DESC, stay.id DESC`, [guestId]);
    },

    async reserve(guestId, propertyId, start, end) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize bookings for this listing. The next query sees any committed stay from a concurrent request.
        const { rows: [property] } = await client.query(
          'SELECT owner_id, cost_per_night FROM properties WHERE id = $1 AND active FOR UPDATE', [propertyId]
        );
        let reservation = null;
        if (property && property.owner_id !== guestId) {
          const result = await client.query(`
            INSERT INTO reservations (property_id, guest_id, start_date, end_date, cost_per_night)
            SELECT $1, $2, $3::date, $4::date, $5
            WHERE $3::date >= CURRENT_DATE AND NOT EXISTS (
              SELECT 1 FROM reservations
              WHERE property_id = $1 AND cancelled_at IS NULL AND start_date < $4::date AND end_date > $3::date
            )
            RETURNING id`, [propertyId, guestId, start, end, property.cost_per_night]);
          [reservation] = result.rows;
        }
        await client.query('COMMIT');
        return reservation;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    cancel(guestId, id) {
      return first(`
        UPDATE reservations SET cancelled_at = now()
        WHERE id = $1 AND guest_id = $2 AND cancelled_at IS NULL AND start_date >= CURRENT_DATE
        RETURNING id`, [id, guestId]);
    },

    addReview(guestId, id, rating, message) {
      return first(`
        INSERT INTO property_reviews (reservation_id, rating, message)
        SELECT id, $3, $4 FROM reservations
        WHERE id = $1 AND guest_id = $2 AND cancelled_at IS NULL AND end_date <= CURRENT_DATE
        ON CONFLICT (reservation_id) DO NOTHING RETURNING id`, [id, guestId, rating, message]);
    },

    close: () => pool.end(),
  };
}

module.exports = { createDatabase };
