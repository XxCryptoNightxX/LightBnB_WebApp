const path = require('node:path');
const { randomBytes } = require('node:crypto');
const express = require('express');
const cookieSession = require('cookie-session');
const { createDatabase } = require('./db/database');
const { apiRoutes } = require('./routes/apiRoutes');
const { userRoutes } = require('./routes/userRoutes');

function createApp(database, sessionKey = randomBytes(32).toString('hex')) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' https:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const origin = req.get('Origin');
    if (req.method === 'POST' && origin && origin !== req.protocol + '://' + req.get('Host')) {
      return res.status(403).json({ error: 'This request came from a different site.' });
    }
    next();
  });
  app.get('/vendor/jquery.js', (req, res) => {
    res.sendFile(path.join(path.dirname(require.resolve('jquery')), 'jquery.min.js'));
  });
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieSession({
    name: 'lightbnb',
    keys: [sessionKey],
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 8 * 60 * 60 * 1000,
  }));
  app.use('/api', apiRoutes(database));
  app.use('/users', userRoutes(database));
  app.use((req, res) => res.status(404).json({ error: 'Page not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status === 400 || error.status === 413) {
      return res.status(error.status).json({ error: 'Invalid or oversized request.' });
    }
    console.error(error);
    res.status(500).json({ error: 'LightBnB could not complete the request.' });
  });
  return app;
}

if (require.main === module) {
  const database = createDatabase();
  const port = Number(process.env.PORT || 3007);
  createApp(database, process.env.SESSION_KEY).listen(port, '127.0.0.1', () => {
    console.log('LightBnB is listening at http://127.0.0.1:' + port);
  });
}

module.exports = { createApp };
