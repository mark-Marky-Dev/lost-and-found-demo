/* =========================================================================
   store.js — Campus Lost & Found data layer
   All state lives in localStorage. No server required.
   ========================================================================= */
(function () {
  'use strict';

  var KEYS = {
    items: 'campuslf.items.v1',
    users: 'campuslf.users.v1',
    session: 'campuslf.session.v1',
    settings: 'campuslf.settings.v1'
  };

  var CATEGORIES = [
    'Electronics', 'ID & Cards', 'Bags', 'Clothing', 'Keys',
    'Books & Notes', 'Water Bottles', 'Jewelry', 'Sports Gear', 'Other'
  ];

  var LOCATIONS = [
    'Library', 'Student Union', 'Cafeteria', 'Gym & Sports Hall',
    'Lecture Hall A', 'Lecture Hall B', 'Science Block', 'Engineering Block',
    'Parking Lot', 'Dormitory', 'Bus Stop', 'Campus Grounds'
  ];

  /* ---------------------------------------------------------------- utils */

  /* Some browsers block localStorage for file:// pages. Fall back to memory
     so the site still works (without persistence) instead of breaking. */
  var memory = {};
  var canStore = (function () {
    try {
      var probe = '__campuslf_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  })();

  function clone(value) {
    try { return JSON.parse(JSON.stringify(value)); } catch (err) { return value; }
  }

  function read(key, fallback) {
    if (!canStore) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? clone(memory[key]) : fallback;
    }
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function write(key, value) {
    if (!canStore) {
      memory[key] = clone(value);
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      var e = new Error('storage-full');
      e.code = 'storage-full';
      throw e;
    }
  }

  function remove(key) {
    if (!canStore) { delete memory[key]; return; }
    try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
  }

  function warnIfReadOnly() {
    if (canStore || !document.body) return;
    var note = document.createElement('div');
    note.className = 'notice notice--warn';
    note.style.cssText = 'border-radius:0;padding:.6rem 1rem;font-size:.82rem;justify-content:center';
    note.innerHTML = '<b>Heads up:</b><span>This browser is blocking local storage, so your changes ' +
      'will not be saved. Try opening the site from a local web server (see the README) ' +
      'or a different browser.</span>';
    document.body.insertBefore(note, document.body.firstChild);
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' +
      Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* Demo-only password hashing. Not cryptographically secure — this is a
     front-end prototype, never store real passwords this way. */
  function fnv(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function hashPassword(password, salt) {
    return fnv(salt + '::' + password) + fnv(password + '#' + salt + '#campuslf');
  }

  function daysAgo(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  }

  function isoDay(n) {
    var d = daysAgo(n);
    return d.toISOString().slice(0, 10);
  }

  function isoTime(n) {
    return daysAgo(n).toISOString();
  }

  /* --------------------------------------------------------------- users */

  function getUsers() { return read(KEYS.users, []); }
  function saveUsers(users) { write(KEYS.users, users); }

  function getSession() {
    var s = read(KEYS.session, null);
    if (!s || !s.userId) return null;
    var user = getUsers().filter(function (u) { return u.id === s.userId; })[0];
    return user || null;
  }

  function currentUser() { return getSession(); }

  function isAdmin() {
    var u = currentUser();
    return !!u && u.role === 'admin';
  }

  function register(name, email, password) {
    name = String(name || '').trim();
    email = String(email || '').trim().toLowerCase();
    if (name.length < 2) throw new Error('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
    if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters.');

    var users = getUsers();
    if (users.some(function (u) { return u.email === email; })) {
      throw new Error('An account with that email already exists.');
    }

    var salt = Math.random().toString(36).slice(2, 10);
    var user = {
      id: uid('u'),
      name: name,
      email: email,
      salt: salt,
      pass: hashPassword(password, salt),
      role: users.length === 0 ? 'admin' : 'user',
      createdAt: new Date().toISOString()
    };
    users.push(user);
    saveUsers(users);
    write(KEYS.session, { userId: user.id, at: new Date().toISOString() });
    return user;
  }

  function login(email, password) {
    email = String(email || '').trim().toLowerCase();
    var user = getUsers().filter(function (u) { return u.email === email; })[0];
    if (!user || user.pass !== hashPassword(String(password || ''), user.salt)) {
      throw new Error('Email or password is incorrect.');
    }
    write(KEYS.session, { userId: user.id, at: new Date().toISOString() });
    return user;
  }

  function logout() {
    remove(KEYS.session);
  }

  function updateUser(id, patch) {
    var users = getUsers();
    var idx = users.findIndex(function (u) { return u.id === id; });
    if (idx === -1) return null;
    users[idx] = Object.assign({}, users[idx], patch);
    saveUsers(users);
    return users[idx];
  }

  function deleteUser(id) {
    saveUsers(getUsers().filter(function (u) { return u.id !== id; }));
  }

  /* ------------------------------------------------------------- settings */

  function getSettings() {
    return Object.assign({ autoApprove: true }, read(KEYS.settings, {}));
  }

  function saveSettings(patch) {
    var next = Object.assign(getSettings(), patch);
    write(KEYS.settings, next);
    return next;
  }

  /* ---------------------------------------------------------------- items */

  function getItems() {
    var list = read(KEYS.items, []);
    return Array.isArray(list) ? list : [];
  }

  function saveItems(items) { write(KEYS.items, items); }

  function getItem(id) {
    return getItems().filter(function (i) { return i.id === id; })[0] || null;
  }

  function createItem(data) {
    var user = currentUser();
    if (!user) throw new Error('You must be logged in to post an item.');
    var settings = getSettings();

    var item = {
      id: uid('i'),
      type: data.type === 'found' ? 'found' : 'lost',
      title: String(data.title || '').trim(),
      category: CATEGORIES.indexOf(data.category) >= 0 ? data.category : 'Other',
      location: String(data.location || '').trim(),
      date: data.date || isoDay(0),
      description: String(data.description || '').trim(),
      photo: data.photo || '',
      contactName: user.name,
      contactEmail: String(data.contactEmail || user.email).trim(),
      contactPhone: String(data.contactPhone || '').trim(),
      ownerId: user.id,
      ownerName: user.name,
      status: 'open',
      approved: settings.autoApprove,
      claims: [],
      createdAt: new Date().toISOString()
    };

    var items = getItems();
    items.unshift(item);
    saveItems(items);
    return item;
  }

  function updateItem(id, patch) {
    var items = getItems();
    var idx = items.findIndex(function (i) { return i.id === id; });
    if (idx === -1) return null;
    items[idx] = Object.assign({}, items[idx], patch);
    saveItems(items);
    return items[idx];
  }

  function deleteItem(id) {
    saveItems(getItems().filter(function (i) { return i.id !== id; }));
  }

  function isVisible(item) {
    var user = currentUser();
    if (item.approved) return true;
    if (!user) return false;
    return user.role === 'admin' || user.id === item.ownerId;
  }

  function visibleItems() {
    return getItems().filter(isVisible);
  }

  /* --------------------------------------------------------------- claims */

  function addClaim(itemId, message) {
    var user = currentUser();
    if (!user) throw new Error('You must be logged in to claim an item.');
    var item = getItem(itemId);
    if (!item) throw new Error('That listing no longer exists.');
    if (item.ownerId === user.id) throw new Error('You cannot claim your own listing.');
    if (item.status === 'resolved') throw new Error('This item has already been returned.');
    if (item.claims.some(function (c) { return c.userId === user.id; })) {
      throw new Error('You already sent a claim for this item.');
    }

    item.claims.push({
      id: uid('c'),
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      message: String(message || '').trim(),
      status: 'pending',
      createdAt: new Date().toISOString()
    });
    updateItem(itemId, { claims: item.claims });
    return item;
  }

  function respondToClaim(itemId, claimId, decision) {
    var item = getItem(itemId);
    if (!item) return null;
    var claim = item.claims.filter(function (c) { return c.id === claimId; })[0];
    if (!claim) return null;

    claim.status = decision === 'approve' ? 'approved' : 'declined';
    claim.respondedAt = new Date().toISOString();

    var patch = { claims: item.claims };
    if (claim.status === 'approved') {
      patch.status = 'claimed';
      patch.claimedBy = claim.userName;
      // Any other pending claims are no longer actionable.
      item.claims.forEach(function (c) {
        if (c.id !== claimId && c.status === 'pending') {
          c.status = 'declined';
          c.respondedAt = claim.respondedAt;
        }
      });
    }
    return updateItem(itemId, patch);
  }

  /* ----------------------------------------------------------- seed data */

  function seed() {
    var users = getUsers();

    if (users.length === 0) {
      var adminSalt = 'a1b2c3d4';
      var studentSalt = 'z9y8x7w6';
      users = [
        {
          id: 'u_admin', name: 'Campus Safety Office', email: 'admin@campus.edu',
          salt: adminSalt, pass: hashPassword('admin123', adminSalt),
          role: 'admin', createdAt: isoTime(120)
        },
        {
          id: 'u_maya', name: 'Maya Chen', email: 'maya@campus.edu',
          salt: studentSalt, pass: hashPassword('student123', studentSalt),
          role: 'user', createdAt: isoTime(60)
        },
        {
          id: 'u_daniel', name: 'Daniel Okafor', email: 'daniel@campus.edu',
          salt: studentSalt, pass: hashPassword('student123', studentSalt),
          role: 'user', createdAt: isoTime(45)
        }
      ];
      saveUsers(users);
    }

    if (getItems().length === 0) {
      var demo = [
        {
          type: 'lost', title: 'Black iPhone 13 with a blue case',
          category: 'Electronics', location: 'Student Union',
          date: isoDay(1), days: 1,
          description: 'Lost somewhere between the coffee shop and the second-floor lounge. The lock screen is a photo of a golden retriever. Case has a small crack on the bottom-left corner. Happy to give a reward for its return.',
          ownerId: 'u_maya', ownerName: 'Maya Chen',
          contactEmail: 'maya@campus.edu', contactPhone: '+1 555 0134'
        },
        {
          type: 'found', title: 'Set of keys with a red carabiner',
          category: 'Keys', location: 'Gym & Sports Hall',
          date: isoDay(1), days: 1,
          description: 'Found on the bench near the lockers after the 6pm badminton session. Three keys and a small brass tag that looks like a dorm key. Dropped them at the front desk of the gym.',
          ownerId: 'u_daniel', ownerName: 'Daniel Okafor',
          contactEmail: 'daniel@campus.edu', contactPhone: ''
        },
        {
          type: 'lost', title: 'Student ID card — Priya Raman',
          category: 'ID & Cards', location: 'Lecture Hall B',
          date: isoDay(2), days: 2,
          description: 'Left it on the desk in the last row after the Monday morning statistics lecture. Please hand it to the Student Services desk or message me here.',
          ownerId: 'u_maya', ownerName: 'Maya Chen',
          contactEmail: 'maya@campus.edu', contactPhone: ''
        },
        {
          type: 'found', title: 'White AirPods Pro in a charging case',
          category: 'Electronics', location: 'Library',
          date: isoDay(3), days: 3,
          description: 'Found tucked between the cushions of the armchairs on the third floor of the library. Case has a tiny smiley sticker on the back. I left them with the library help desk.',
          ownerId: 'u_daniel', ownerName: 'Daniel Okafor',
          contactEmail: 'daniel@campus.edu', contactPhone: ''
        },
        {
          type: 'found', title: 'Navy blue hoodie, size M',
          category: 'Clothing', location: 'Engineering Block',
          date: isoDay(4), days: 4,
          description: 'Left hanging on the back of a chair in room E-204 after the robotics club meeting. Nothing in the pockets. I will bring it to the club room on Thursday.',
          ownerId: 'u_daniel', ownerName: 'Daniel Okafor',
          contactEmail: 'daniel@campus.edu', contactPhone: ''
        },
        {
          type: 'lost', title: 'Scientific calculator (Casio fx-991)',
          category: 'Electronics', location: 'Science Block',
          date: isoDay(5), days: 5,
          description: 'My name is written on the back in black marker. Probably left it in the chemistry lab after the practical session on Tuesday afternoon.',
          ownerId: 'u_maya', ownerName: 'Maya Chen',
          contactEmail: 'maya@campus.edu', contactPhone: ''
        },
        {
          type: 'found', title: 'Grey canvas backpack with textbooks',
          category: 'Bags', location: 'Cafeteria',
          date: isoDay(6), days: 6,
          description: 'Found under a table by the window during lunch. Contains two engineering textbooks and a green pencil case. Handed in to the cafeteria manager.',
          ownerId: 'u_daniel', ownerName: 'Daniel Okafor',
          contactEmail: 'daniel@campus.edu', contactPhone: ''
        },
        {
          type: 'lost', title: 'Prescription glasses in a brown case',
          category: 'Other', location: 'Campus Grounds',
          date: isoDay(7), days: 7,
          description: 'Thin gold frames, brown hard case with a small scratch. I think I dropped them somewhere on the lawn near the fountain while studying outside.',
          ownerId: 'u_maya', ownerName: 'Maya Chen',
          contactEmail: 'maya@campus.edu', contactPhone: ''
        }
      ];

      var items = demo.map(function (d) {
        var createdAt = isoTime(d.days);
        return {
          id: uid('i'),
          type: d.type,
          title: d.title,
          category: d.category,
          location: d.location,
          date: d.date,
          description: d.description,
          photo: '',
          contactName: d.ownerName,
          contactEmail: d.contactEmail,
          contactPhone: d.contactPhone,
          ownerId: d.ownerId,
          ownerName: d.ownerName,
          status: 'open',
          approved: true,
          claims: [],
          createdAt: createdAt
        };
      });

      // One resolved example so the status filters have something to show.
      items[6].status = 'resolved';
      items[6].claimedBy = 'Maya Chen';

      saveItems(items);
    }

    if (!read(KEYS.settings, null)) {
      saveSettings({ autoApprove: true });
    }
  }

  /* ------------------------------------------------------------- exports */

  window.LF = {
    CATEGORIES: CATEGORIES,
    LOCATIONS: LOCATIONS,
    seed: seed,
    uid: uid,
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
    saveSettings: saveSettings,
    // items
    getItems: getItems,
    getItem: getItem,
    visibleItems: visibleItems,
    createItem: createItem,
    updateItem: updateItem,
    deleteItem: deleteItem,
    isVisible: isVisible,
    // claims
    addClaim: addClaim,
    respondToClaim: respondToClaim,
    // maintenance
    storageAvailable: canStore,
    resetAll: function () {
      [KEYS.items, KEYS.users, KEYS.session, KEYS.settings].forEach(remove);
      seed();
    }
  };

  seed();
  warnIfReadOnly();
})();
