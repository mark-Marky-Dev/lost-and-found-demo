/* =========================================================================
   store.js — Campus Lost & Found data layer (browser API client)
   Talks to the Express/MySQL backend; session auth uses an httpOnly cookie.
   ========================================================================= */
(function () {
  'use strict';

  var API_BASE = window.LF_API_BASE || '';
  var state = { user: null };

  var CATEGORIES = [
    'Electronics',
    'ID & Cards',
    'Bags',
    'Clothing',
    'Keys',
    'Books & Notes',
    'Water Bottles',
    'Jewelry',
    'Sports Gear',
    'Other'
  ];

  var LOCATIONS = [
    'Library',
    'Student Union',
    'Cafeteria',
    'Gym & Sports Hall',
    'Lecture Hall A',
    'Lecture Hall B',
    'Science Block',
    'Engineering Block',
    'Parking Lot',
    'Dormitory',
    'Bus Stop',
    'Campus Grounds'
  ];

  function request(path, options) {
    var opts = Object.assign({ credentials: 'same-origin' }, options || {});
    var headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    if (opts.body && !(opts.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    opts.headers = headers;
    return fetch(API_BASE + path, opts).then(function (res) {
      if (res.status === 204) return null;
      return res.text().then(function (text) {
        var data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!res.ok) {
          var err = new Error((data && data.error && data.error.message) || 'Something went wrong. Please try again.');
          err.status = res.status;
          err.code = data && data.error && data.error.code;
          throw err;
        }
        return data;
      });
    });
  }

  function setUser(user) {
    state.user = user || null;
    return state.user;
  }

  var ready = request('/api/auth/me')
    .then(function (data) {
      return setUser(data && data.user);
    })
    .catch(function () {
      return setUser(null);
    });

  function currentUser() {
    return state.user;
  }

  function isAdmin() {
    return !!state.user && state.user.role === 'admin';
  }

  function register(name, email, password) {
    return request('/api/auth/register', {
      method: 'POST',
      body: { name: name, email: email, password: password }
    }).then(function (data) {
      return setUser(data.user);
    });
  }

  function login(email, password) {
    return request('/api/auth/login', {
      method: 'POST',
      body: { email: email, password: password }
    }).then(function (data) {
      return setUser(data.user);
    });
  }

  function logout() {
    return request('/api/auth/logout', { method: 'POST' }).then(function () {
      setUser(null);
    });
  }

  function getUsers() {
    return request('/api/users').then(function (data) {
      return data.users;
    });
  }

  function updateUser(id, patch) {
    return request('/api/users/' + encodeURIComponent(id), { method: 'PATCH', body: patch }).then(function (data) {
      return data.user;
    });
  }

  function deleteUser(id) {
    return request('/api/users/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  function getSettings() {
    return request('/api/settings').then(function (data) {
      return data.settings;
    });
  }

  function saveSettings(patch) {
    return request('/api/settings', { method: 'PUT', body: patch }).then(function (data) {
      return data.settings;
    });
  }

  function getItems() {
    return request('/api/items').then(function (data) {
      return data.items;
    });
  }

  function visibleItems() {
    return getItems();
  }

  function getItem(id) {
    return request('/api/items/' + encodeURIComponent(id))
      .then(function (data) {
        return data.item;
      })
      .catch(function (err) {
        if (err.status === 404) return null;
        throw err;
      });
  }

  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl).split(',');
    var mimeMatch = (parts[0] || '').match(/data:([^;]+)/);
    var mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    var binary = atob(parts[1] || '');
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function createItem(data) {
    var form = new FormData();
    Object.keys(data).forEach(function (key) {
      if (key === 'photo') {
        if (data.photo) form.append('photo', dataUrlToBlob(data.photo), 'photo.jpg');
      } else if (data[key] != null) {
        form.append(key, data[key]);
      }
    });
    return request('/api/items', { method: 'POST', body: form }).then(function (res) {
      return res.item;
    });
  }

  function updateItem(id, patch) {
    return request('/api/items/' + encodeURIComponent(id), { method: 'PATCH', body: patch }).then(function (res) {
      return res.item;
    });
  }

  function deleteItem(id) {
    return request('/api/items/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  function isVisible(item) {
    if (!item) return false;
    if (item.approved) return true;
    var user = currentUser();
    return !!user && (user.role === 'admin' || user.id === item.ownerId);
  }

  function addClaim(itemId, message) {
    return request('/api/items/' + encodeURIComponent(itemId) + '/claims', {
      method: 'POST',
      body: { message: message }
    }).then(function (res) {
      return res.item;
    });
  }

  function respondToClaim(itemId, claimId, decision) {
    return request('/api/items/' + encodeURIComponent(itemId) + '/claims/' + encodeURIComponent(claimId), {
      method: 'PATCH',
      body: { decision: decision }
    }).then(function (res) {
      return res.item;
    });
  }

  function resetAll() {
    return request('/api/admin/reset', { method: 'POST' }).then(function () {
      setUser(null);
    });
  }

  function seed() {
    return Promise.resolve();
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  window.LF = {
    ready: ready,
    CATEGORIES: CATEGORIES,
    LOCATIONS: LOCATIONS,
    seed: seed,
    uid: uid,
    storageAvailable: false,
    getUsers: getUsers,
    currentUser: currentUser,
    isAdmin: isAdmin,
    register: register,
    login: login,
    logout: logout,
    updateUser: updateUser,
    deleteUser: deleteUser,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getItems: getItems,
    getItem: getItem,
    visibleItems: visibleItems,
    createItem: createItem,
    updateItem: updateItem,
    deleteItem: deleteItem,
    isVisible: isVisible,
    addClaim: addClaim,
    respondToClaim: respondToClaim,
    resetAll: resetAll
  };
})();
