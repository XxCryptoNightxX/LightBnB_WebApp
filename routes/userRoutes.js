const express = require('express');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const deriveKey = promisify(scrypt);
const missingAccountHash = '0'.repeat(32) + ':' + '0'.repeat(128);

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { email, password };
}

function userRoutes(database) {
  const router = express.Router();
  router.post('/', async (req, res) => {
    const { email, password } = credentials(req.body);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 10 || password.length > 128) {
      return res.status(400).json({ error: 'Enter a name, valid email, and password of 10 to 128 characters.' });
    }

    const salt = randomBytes(16).toString('hex');
    const key = await deriveKey(password, salt, 64);
    const user = await database.addUser(name, email, salt + ':' + key.toString('hex'));
    if (!user) return res.status(409).json({ error: 'An account already uses that email.' });
    req.session = { userId: user.id };
    res.status(201).json({ user });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = credentials(req.body);
    if (!email || email.length > 254 || !password || password.length > 128) {
      return res.status(400).json({ error: 'Enter your email and password.' });
    }

    const account = await database.getUserWithEmail(email);
    const encoded = account?.password_hash ?? '';
    const enabled = /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded);
    const [salt, expected] = (enabled ? encoded : missingAccountHash).split(':');
    const key = await deriveKey(password, salt, 64);
    if (!timingSafeEqual(key, Buffer.from(expected, 'hex')) || !enabled) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const { id, name } = account;
    req.session = { userId: id };
    res.json({ user: { id, name, email } });
  });

  router.post('/logout', (req, res) => {
    req.session = null;
    res.json({ user: null });
  });

  router.get('/me', async (req, res) => {
    const user = req.session?.userId ? await database.getUserWithId(req.session.userId) : null;
    res.json({ user: user ?? null });
  });

  return router;
}

module.exports = { userRoutes };
