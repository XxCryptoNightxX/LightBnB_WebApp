$(() => {
  let user = null;
  let currentView = 'explore';
  let latestSearch = 0;
  let latestTrips = 0;
  let pendingBooking = null;
  const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
  const price = cents => currency.format(cents / 100);
  const input = (name, type) => $('<input>').attr({ name, type }).prop('required', true);
  const label = (name, control) => $('<label>').text(name + ' ').append(control);
  const notify = (message, error = false) => $('#feedback')
    .text(message).toggleClass('error', error).prop('hidden', !message);
  const post = (url, data) => request(url, { method: 'POST', data });

  function updateAccount(account) {
    user = account;
    $('[data-account]').prop('hidden', !user);
    $('[data-anonymous]').prop('hidden', Boolean(user));
  }

  function show(view) {
    currentView = view;
    $('main > section').prop('hidden', true);
    $('#' + view).prop('hidden', false).find('h1').trigger('focus');
    notify('');
    if (view === 'trips') loadTrips();
  }

  async function submit(form, action) {
    const button = $(form).find('button[type="submit"], button:not([type])').first();
    button.prop('disabled', true);
    notify('');
    try {
      await action();
    } catch (error) {
      notify(error.message, true);
    } finally {
      button.prop('disabled', false);
    }
  }

  function bookingCard(property) {
    const start = input('start_date', 'date').val($('#search [name=start_date]').val());
    const end = input('end_date', 'date').val($('#search [name=end_date]').val());
    const form = $('<form class="booking">').append(
      label('Check-in', start), label('Checkout', end), $('<button class="primary">').text('Book stay')
    );
    form.on('submit', event => {
      event.preventDefault();
      const data = form.serialize() + '&property_id=' + property.id;
      if (!user) {
        pendingBooking = data;
        show('login');
        notify('Sign in to continue booking ' + property.title + '.');
        return;
      }
      submit(form, () => book(data));
    });

    const visual = $('<div class="listing-image" aria-hidden="true">');
    if (property.thumbnail_photo_url) {
      $('<img alt="" loading="lazy">').attr('src', property.thumbnail_photo_url)
        .on('error', event => $(event.target).remove()).appendTo(visual);
    }
    const details = $('<div class="card-body">').append(
      $('<p class="location">').text(property.city + ', ' + property.province),
      $('<h3>').text(property.title),
      $('<p>').text(property.description),
      $('<p class="muted">').text(property.number_of_bedrooms + ' bedrooms · ' +
        property.number_of_bathrooms + ' bathrooms · ' + property.parking_spaces + ' parking'),
      $('<p>').text(price(property.cost_per_night) + ' / night · ' +
        (property.average_rating === null ? 'No ratings yet' : property.average_rating + ' / 5')),
      $('<details>').append($('<summary>').text('Select dates'), form)
    );
    return $('<article class="card">').append(visual, details);
  }

  async function loadListings() {
    const search = ++latestSearch;
    $('#listing-count').text('Loading listings…');
    try {
      const { properties } = await request('/api/properties?' + $('#search').serialize());
      if (search !== latestSearch) return;
      $('#listings').empty().append(properties.map(bookingCard));
      $('#listing-count').text(properties.length === 0 ? 'No stays match your search.' : '');
    } catch (error) {
      if (search === latestSearch) $('#listing-count').text(error.message);
    }
  }

  async function book(data) {
    await post('/api/reservations', data);
    show('trips');
    notify('Your reservation is confirmed.');
    loadListings();
  }

  function tripCard(trip) {
    const content = $('<article class="card trip">').append(
      $('<h2>').text(trip.title), $('<p>').text(trip.city + ' · ' + trip.status),
      $('<p>').text(trip.start_date + ' to ' + trip.end_date),
      $('<p>').text(price(trip.cost_per_night * trip.nights) + ' for ' + trip.nights + ' nights')
    );

    if (trip.status === 'Upcoming') {
      $('<button type="button">').text('Cancel reservation').on('click', async event => {
        event.currentTarget.disabled = true;
        try {
          await post('/api/reservations/' + trip.id + '/cancel');
          await loadTrips();
          loadListings();
          notify('Reservation cancelled.');
        } catch (error) {
          notify(error.message, true);
          event.target.disabled = false;
        }
      }).appendTo(content);
    }
    if (trip.can_review) {
      const rating = input('rating', 'number').attr({ min: 1, max: 5, step: 1 });
      const message = $('<textarea name="message" maxlength="500" required rows="3">');
      const review = $('<form>').append(
        label('Rating (1–5)', rating), label('Review', message), $('<button class="primary">').text('Submit review')
      );
      review.on('submit', event => {
        event.preventDefault();
        submit(review, async () => {
          await post('/api/reservations/' + trip.id + '/review', review.serialize());
          await loadTrips();
          loadListings();
          notify('Review saved.');
        });
      });
      content.append(review);
    }
    return content;
  }

  async function loadTrips() {
    const requestId = ++latestTrips;
    $('#trip-list').empty().append($('<p>').text('Loading trips…'));
    try {
      const { reservations } = await request('/api/reservations');
      if (requestId !== latestTrips || currentView !== 'trips') return;
      const items = reservations.length ? reservations.map(tripCard) : $('<p>').text('No reservations yet.');
      $('#trip-list').empty().append(items);
    } catch (error) {
      if (requestId === latestTrips && currentView === 'trips') $('#trip-list').text(error.message);
    }
  }

  $('[data-view]').on('click', event => {
    const view = event.currentTarget.dataset.view;
    if (view === 'explore') pendingBooking = null;
    show(view);
  });
  $('#search').on('submit', event => { event.preventDefault(); loadListings(); })
    .on('reset', () => setTimeout(loadListings, 0));

  $('form[data-action]').on('submit', function (event) {
    event.preventDefault();
    submit(this, async () => {
      const { user: account } = await post(this.dataset.action, $(this).serialize());
      this.reset();
      updateAccount(account);
      show('explore');
      if (pendingBooking) {
        const data = pendingBooking;
        pendingBooking = null;
        await book(data);
      } else {
        notify('Welcome, ' + account.name + '.');
      }
    });
  });

  $('#host-form').on('submit', function (event) {
    event.preventDefault();
    submit(this, async () => {
      const { property } = await post('/api/properties', $(this).serialize());
      this.reset();
      $('#search').get(0).reset();
      show('explore');
      notify(property.title + ' is now listed.');
    });
  });

  $('#sign-out').on('click', async () => {
    try {
      await post('/users/logout');
      updateAccount(null);
      pendingBooking = null;
      $('#trip-list').empty();
      show('explore');
      notify('Signed out.');
    } catch (error) {
      notify(error.message, true);
    }
  });

  request('/users/me').then(({ user: account }) => updateAccount(account))
    .catch(error => notify(error.message, true));
  loadListings();
});
