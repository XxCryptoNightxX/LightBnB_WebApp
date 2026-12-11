const express = require('express');

function trimmed(value, max) {
  if (typeof value !== 'string') return '';
  const result = value.trim();
  return result.length <= max ? result : '';
}

function money(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(String(value))) return NaN;
  return Math.round(Number(value) * 100);
}

function integer(value, max) {
  if (value == null || value === '') return NaN;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= max ? number : NaN;
}

function isDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return false;
  const instance = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(instance.getTime()) && instance.toISOString().slice(0, 10) === date;
}

function validDates(start, end) {
  return isDate(start) && isDate(end) && start < end &&
    (Date.parse(end) - Date.parse(start)) / 86400000 <= 365;
}

function photoUrl(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : false;
  } catch {
    return false;
  }
}

function signInRequired(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Sign in to continue.' });
  next();
}

function apiRoutes(database) {
  const router = express.Router();

  router.get('/properties', async (req, res) => {
    const { city, minimum_price_per_night, maximum_price_per_night, minimum_rating, start_date, end_date } = req.query;
    const minimum = minimum_price_per_night ? money(minimum_price_per_night) : 0;
    const maximum = maximum_price_per_night ? money(maximum_price_per_night) : 10000000;
    const rating = minimum_rating ? Number(minimum_rating) : 0;
    const hasDates = Boolean(start_date || end_date);
    if ((city && !trimmed(city, 80)) || !Number.isFinite(minimum) || !Number.isFinite(maximum) ||
        minimum > maximum || maximum > 10000000 || !Number.isFinite(rating) || rating < 0 || rating > 5 ||
        (hasDates && !validDates(start_date, end_date))) {
      return res.status(400).json({ error: 'Check your filters. Enter both dates with checkout after check-in.' });
    }

    const properties = await database.getAllProperties({
      city: trimmed(city, 80), minimum, maximum, rating,
      start: hasDates ? start_date : null, end: hasDates ? end_date : null,
    });
    res.json({ properties });
  });

  router.post('/properties', signInRequired, async (req, res) => {
    const body = req.body ?? {};
    const property = {
      title: trimmed(body.title, 100),
      description: trimmed(body.description, 1000),
      photo: photoUrl(body.thumbnail_photo_url),
      cost: money(body.cost_per_night),
      bedrooms: integer(body.number_of_bedrooms, 50),
      bathrooms: integer(body.number_of_bathrooms, 50),
      parking: integer(body.parking_spaces, 50),
      country: trimmed(body.country, 80),
      street: trimmed(body.street, 120),
      city: trimmed(body.city, 80),
      province: trimmed(body.province, 80),
      postCode: trimmed(body.post_code, 20),
    };
    if (![property.title, property.description, property.country, property.street,
      property.city, property.province, property.postCode].every(Boolean) ||
      ![property.cost, property.bedrooms, property.bathrooms, property.parking].every(Number.isFinite) ||
      property.cost < 100 || property.cost > 10000000 || property.photo === false) {
      return res.status(400).json({ error: 'Check your listing. Use a valid price and an HTTPS photo URL if provided.' });
    }

    res.status(201).json({ property: await database.addProperty(req.session.userId, property) });
  });

  router.get('/reservations', signInRequired, async (req, res) => {
    res.json({ reservations: await database.getAllReservations(req.session.userId) });
  });

  router.post('/reservations', signInRequired, async (req, res) => {
    const { property_id, start_date, end_date } = req.body ?? {};
    const propertyId = integer(property_id, 2147483647);
    if (!propertyId || !validDates(start_date, end_date)) {
      return res.status(400).json({ error: 'Choose check-in and checkout dates for a stay of 1–365 nights.' });
    }
    const reservation = await database.reserve(req.session.userId, propertyId, start_date, end_date);
    if (!reservation) return res.status(409).json({ error: 'This stay is unavailable for those dates or belongs to your account.' });
    res.status(201).json({ reservation });
  });

  router.post('/reservations/:id/cancel', signInRequired, async (req, res) => {
    const id = integer(req.params.id, 2147483647);
    const reservation = id && await database.cancel(req.session.userId, id);
    if (!reservation) return res.status(404).json({ error: 'No upcoming reservation was found.' });
    res.json({ reservation });
  });

  router.post('/reservations/:id/review', signInRequired, async (req, res) => {
    const id = integer(req.params.id, 2147483647);
    const rating = integer(req.body?.rating, 5);
    const message = trimmed(req.body?.message, 500);
    if (!id || !rating || !message) return res.status(400).json({ error: 'Enter a rating from 1 to 5 and a short review.' });
    const review = await database.addReview(req.session.userId, id, rating, message);
    if (!review) return res.status(409).json({ error: 'Reviews require a completed stay and can be submitted once.' });
    res.status(201).json({ review });
  });

  return router;
}

module.exports = { apiRoutes };
