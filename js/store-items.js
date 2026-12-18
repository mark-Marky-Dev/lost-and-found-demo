/* =========================================================================
   store-items.js — listings, claims and demo seeding for the data layer
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var U = window.LFStoreUtils;
  var KEYS = LF.KEYS;

  function getItems() {
    var list = U.read(KEYS.items, []);
    return Array.isArray(list) ? list : [];
  }

  function saveItems(items) {
    U.write(KEYS.items, items);
  }

  function getItem(id) {
    return (
      getItems().find(function (i) {
        return i.id === id;
      }) || null
    );
  }

  function createItem(data) {
    var user = LF.currentUser();
    if (!user) throw new Error('You must be logged in to post an item.');
    var settings = LF.getSettings();

    var item = {
      id: U.uid('i'),
      type: data.type === 'found' ? 'found' : 'lost',
      title: String(data.title || '').trim(),
      category: LF.CATEGORIES.indexOf(data.category) >= 0 ? data.category : 'Other',
      location: String(data.location || '').trim(),
      date: data.date || U.isoDay(0),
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
    var idx = items.findIndex(function (i) {
      return i.id === id;
    });
    if (idx === -1) return null;
    items[idx] = Object.assign({}, items[idx], patch);
    saveItems(items);
    return items[idx];
  }

  function deleteItem(id) {
    saveItems(
      getItems().filter(function (i) {
        return i.id !== id;
      })
    );
  }

  function isVisible(item) {
    var user = LF.currentUser();
    if (item.approved) return true;
    if (!user) return false;
    return user.role === 'admin' || user.id === item.ownerId;
  }

  function visibleItems() {
    return getItems().filter(isVisible);
  }

  /* --------------------------------------------------------------- claims */

  function addClaim(itemId, message) {
    var user = LF.currentUser();
    if (!user) throw new Error('You must be logged in to claim an item.');
    var item = getItem(itemId);
    if (!item) throw new Error('That listing no longer exists.');
    if (item.ownerId === user.id) throw new Error('You cannot claim your own listing.');
    if (item.status === 'resolved') throw new Error('This item has already been returned.');
    if (
      item.claims.some(function (c) {
        return c.userId === user.id;
      })
    ) {
      throw new Error('You already sent a claim for this item.');
    }

    item.claims.push({
      id: U.uid('c'),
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
    var claim = item.claims.find(function (c) {
      return c.id === claimId;
    });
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
    if (LF.getUsers().length === 0) {
      U.write(
        KEYS.users,
        window.LF_SEED.users.map(function (u) {
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            salt: u.salt,
            pass: U.hashPassword(u.password, u.salt),
            role: u.role,
            createdAt: U.isoTime(u.daysAgo)
          };
        })
      );
    }

    if (getItems().length === 0) {
      saveItems(
        window.LF_SEED.items.map(function (d) {
          return {
            id: U.uid('i'),
            type: d.type,
            title: d.title,
            category: d.category,
            location: d.location,
            date: U.isoDay(d.daysAgo),
            description: d.description,
            photo: '',
            contactName: d.ownerName,
            contactEmail: d.contactEmail,
            contactPhone: d.contactPhone,
            ownerId: d.ownerId,
            ownerName: d.ownerName,
            status: d.status || 'open',
            claimedBy: d.claimedBy || '',
            approved: true,
            claims: [],
            createdAt: U.isoTime(d.daysAgo)
          };
        })
      );
    }

    if (!U.read(KEYS.settings, null)) LF.saveSettings({ autoApprove: true });
  }

  Object.assign(LF, {
    seed: seed,
    getItems: getItems,
    getItem: getItem,
    visibleItems: visibleItems,
    createItem: createItem,
    updateItem: updateItem,
    deleteItem: deleteItem,
    isVisible: isVisible,
    addClaim: addClaim,
    respondToClaim: respondToClaim,
    resetAll: function () {
      [KEYS.items, KEYS.users, KEYS.session, KEYS.settings].forEach(U.remove);
      seed();
    }
  });

  seed();
  U.warnIfReadOnly();
})();
