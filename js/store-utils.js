/* =========================================================================
   store-utils.js — localStorage helpers, ids, password hashing, date helpers
   ========================================================================= */
(function () {
  'use strict';

  /* Some browsers block localStorage for file:// pages. Fall back to memory
     so the site still works (without persistence) instead of breaking. */
  var memory = {};
  var canStore = (function () {
    try {
      var probe = '__campuslf_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  })();

  function clone(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }

  function read(key, fallback) {
    if (!canStore) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? clone(memory[key]) : fallback;
    }
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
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
    } catch {
      var e = new Error('storage-full');
      e.code = 'storage-full';
      throw e;
    }
  }

  function remove(key) {
    if (!canStore) {
      delete memory[key];
      return;
    }
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }

  function warnIfReadOnly() {
    if (canStore || !document.body) return;
    var note = document.createElement('div');
    note.className = 'notice notice--warn';
    note.style.cssText = 'border-radius:0;padding:.6rem 1rem;font-size:.82rem;justify-content:center';
    note.innerHTML =
      '<b>Heads up:</b><span>This browser is blocking local storage, so your changes ' +
      'will not be saved. Try opening the site from a local web server (see the README) ' +
      'or a different browser.</span>';
    document.body.insertBefore(note, document.body.firstChild);
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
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
    return daysAgo(n).toISOString().slice(0, 10);
  }

  function isoTime(n) {
    return daysAgo(n).toISOString();
  }

  window.LFStoreUtils = {
    canStore: canStore,
    read: read,
    write: write,
    remove: remove,
    warnIfReadOnly: warnIfReadOnly,
    uid: uid,
    hashPassword: hashPassword,
    isoDay: isoDay,
    isoTime: isoTime
  };
})();
