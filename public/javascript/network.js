window.request = (url, { method = 'GET', data } = {}) => new Promise((resolve, reject) => {
  $.ajax({ url, method, data, dataType: 'json' })
    .done(resolve)
    .fail(xhr => reject(new Error(xhr.responseJSON?.error ?? 'Could not connect to LightBnB.')));
});
