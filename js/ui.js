/* =========================================================================
   ui.js — shared helpers: navigation, cards, badges, toasts
   ========================================================================= */
(function () {
  'use strict';

  var EMOJI = {
    Electronics: '\u{1F4F1}',
    'ID & Cards': '\u{1FAAA}',
    Bags: '\u{1F392}',
    Clothing: '\u{1F9E5}',
    Keys: '\u{1F511}',
    'Books & Notes': '\u{1F4DA}',
    'Water Bottles': '\u{1F4A7}',
    Jewelry: '\u{1F48D}',
    'Sports Gear': '\u{26BD}',
    Other: '\u{1F4E6}'
  };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function emoji(category) {
    return EMOJI[category] || EMOJI['Other'];
  }

  function initials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (p) {
        return p.charAt(0).toUpperCase();
      })
      .join('');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function timeAgo(iso) {
    var then = new Date(iso).getTime();
    if (isNaN(then)) return '';
    var secs = Math.max(1, Math.floor((Date.now() - then) / 1000));
    var table = [
      [60, 'second'],
      [60, 'minute'],
      [24, 'hour'],
      [7, 'day'],
      [4.35, 'week'],
      [12, 'month']
    ];
    var value = secs,
      unit = 'second';
    for (var i = 0; i < table.length; i++) {
      if (value < table[i][0]) {
        unit = table[i][1];
        break;
      }
      value = value / table[i][0];
      unit = table[i][1];
      if (i === table.length - 1) {
        value = Math.floor(value);
      }
    }
    value = Math.floor(value);
    if (unit === 'second' && value < 45) return 'just now';
    return value + ' ' + unit + (value === 1 ? '' : 's') + ' ago';
  }

  /* ------------------------------------------------------------- toasts */

  function toast(message, kind) {
    var host = document.getElementById('toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toasts';
      host.className = 'toasts';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    var el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'info');
    el.innerHTML = '<span class="toast__dot"></span><span>' + esc(message) + '</span>';
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () {
        el.remove();
      }, 260);
    }, 3600);
  }

  function typeBadge(item) {
    return (
      '<span class="badge badge--' +
      (item.type === 'lost' ? 'lost' : 'found') +
      '">' +
      (item.type === 'lost' ? 'Lost' : 'Found') +
      '</span>'
    );
  }

  function statusBadge(item) {
    if (!item.approved) {
      return '<span class="badge badge--review">Pending review</span>';
    }
    if (item.status === 'resolved') return '<span class="badge badge--resolved">Returned</span>';
    if (item.status === 'claimed') return '<span class="badge badge--claimed">Claimed</span>';
    return '';
  }

  function media(item, className) {
    if (item.photo) {
      return (
        '<div class="' +
        className +
        '"><img src="' +
        esc(item.photo) +
        '" alt="Photo of ' +
        esc(item.title) +
        '" loading="lazy"></div>'
      );
    }
    return (
      '<div class="' +
      className +
      ' ' +
      className +
      '--empty" aria-hidden="true">' +
      '<span>' +
      emoji(item.category) +
      '</span></div>'
    );
  }

  function itemCard(item) {
    var pendingClaims = (item.claims || []).filter(function (c) {
      return c.status === 'pending';
    }).length;
    return (
      '' +
      '<article class="card">' +
      '<a class="card__link" href="item.html?id=' +
      encodeURIComponent(item.id) +
      '">' +
      media(item, 'card__media') +
      '<div class="card__body">' +
      '<div class="card__badges">' +
      typeBadge(item) +
      statusBadge(item) +
      '</div>' +
      '<h3 class="card__title">' +
      esc(item.title) +
      '</h3>' +
      '<p class="card__desc">' +
      esc(item.description).slice(0, 110) +
      (item.description.length > 110 ? '…' : '') +
      '</p>' +
      '<ul class="card__meta">' +
      '<li><span aria-hidden="true">\u{1F4CD}</span>' +
      esc(item.location) +
      '</li>' +
      '<li><span aria-hidden="true">\u{1F4C5}</span>' +
      formatDate(item.date) +
      '</li>' +
      '</ul>' +
      '<div class="card__foot">' +
      '<span class="pill">' +
      esc(item.category) +
      '</span>' +
      '<span class="card__time">' +
      timeAgo(item.createdAt) +
      '</span>' +
      '</div>' +
      (pendingClaims
        ? '<div class="card__note">' + pendingClaims + ' pending claim' + (pendingClaims === 1 ? '' : 's') + '</div>'
        : '') +
      '</div>' +
      '</a>' +
      '</article>'
    );
  }

  /* ------------------------------------------------------------ guards */

  function requireLogin(message) {
    if (window.LF.currentUser()) return true;
    var next = location.pathname.split('/').pop() + location.search;
    toast(message || 'Please log in to continue.', 'warn');
    setTimeout(function () {
      location.href = 'login.html?next=' + encodeURIComponent(next);
    }, 700);
    return false;
  }

  window.UI = {
    esc: esc,
    emoji: emoji,
    initials: initials,
    formatDate: formatDate,
    timeAgo: timeAgo,
    toast: toast,
    itemCard: itemCard,
    typeBadge: typeBadge,
    statusBadge: statusBadge,
    media: media,
    requireLogin: requireLogin
  };
})();
