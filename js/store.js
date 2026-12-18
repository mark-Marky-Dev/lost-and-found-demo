/* =========================================================================
   store.js — Campus Lost & Found data layer (core: storage, users, settings)
   All state lives in localStorage. No server required.
   ========================================================================= */
(function () {
  'use strict';

  var U = window.LFStoreUtils;

  var KEYS = {
    items: 'campuslf.items.v1',
    users: 'campuslf.users.v1',
    session: 'campuslf.session.v1',
    settings: 'campuslf.settings.v1'
  };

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

  /* --------------------------------------------------------------- users */

  function getUsers() {
    return U.read(KEYS.users, []);
  }

  function saveUsers(users) {
    U.write(KEYS.users, users);
  }

  function currentUser() {
    var s = U.read(KEYS.session, null);
    if (!s || !s.userId) return null;
    return (
      getUsers().find(function (u) {
        return u.id === s.userId;
      }) || null
    );
  }

  function isAdmin() {
    var u = currentUser();
    return !!u && u.role === 'admin';
  }

  function register(name, email, password) {
    name = String(name || '').trim();
    email = String(email || '')
      .trim()
      .toLowerCase();
    if (name.length < 2) throw new Error('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
    if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters.');

    var users = getUsers();
    if (
      users.some(function (u) {
        return u.email === email;
      })
    ) {
      throw new Error('An account with that email already exists.');
    }

    var salt = Math.random().toString(36).slice(2, 10);
    var user = {
      id: U.uid('u'),
      name: name,
      email: email,
      salt: salt,
      pass: U.hashPassword(password, salt),
      role: users.length === 0 ? 'admin' : 'user',
      createdAt: new Date().toISOString()
    };
    users.push(user);
    saveUsers(users);
    U.write(KEYS.session, { userId: user.id, at: new Date().toISOString() });
    return user;
  }

  function login(email, password) {
    email = String(email || '')
      .trim()
      .toLowerCase();
    var user = getUsers().find(function (u) {
      return u.email === email;
    });
    if (!user || user.pass !== U.hashPassword(String(password || ''), user.salt)) {
      throw new Error('Email or password is incorrect.');
    }
    U.write(KEYS.session, { userId: user.id, at: new Date().toISOString() });
    return user;
  }

  function logout() {
    U.remove(KEYS.session);
  }

  function updateUser(id, patch) {
    var users = getUsers();
    var idx = users.findIndex(function (u) {
      return u.id === id;
    });
    if (idx === -1) return null;
    users[idx] = Object.assign({}, users[idx], patch);
    saveUsers(users);
    return users[idx];
  }

  function deleteUser(id) {
    saveUsers(
      getUsers().filter(function (u) {
        return u.id !== id;
      })
    );
  }

  /* ------------------------------------------------------------- settings */

  function getSettings() {
    return Object.assign({ autoApprove: true }, U.read(KEYS.settings, {}));
  }

  function saveSettings(patch) {
    var next = Object.assign(getSettings(), patch);
    U.write(KEYS.settings, next);
    return next;
  }

  window.LF = {
    CATEGORIES: CATEGORIES,
    LOCATIONS: LOCATIONS,
    KEYS: KEYS,
    uid: U.uid,
    storageAvailable: U.canStore,
    // users
    getUsers: getUsers,
    currentUser: currentUser,
    isAdmin: isAdmin,
    register: register,
    login: login,
    logout: logout,
    updateUser: updateUser,
    deleteUser: deleteUser,
    // settings
    getSettings: getSettings,
    saveSettings: saveSettings
  };
})();
