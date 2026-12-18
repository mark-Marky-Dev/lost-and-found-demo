/* =========================================================================
   admin-views.js — HTML fragments for the moderation panel
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var esc = UI.esc;

  function statsView() {
    var items = LF.getItems();
    var pending = items.filter(function (i) {
      return !i.approved;
    }).length;
    var pendingClaims = items.reduce(function (n, i) {
      return (
        n +
        i.claims.filter(function (c) {
          return c.status === 'pending';
        }).length
      );
    }, 0);
    var returned = items.filter(function (i) {
      return i.status === 'resolved';
    }).length;

    function stat(label, value, cls) {
      return (
        '<div class="stat"><div class="stat__label">' +
        label +
        '</div>' +
        '<div class="stat__value ' +
        (cls || '') +
        '">' +
        value +
        '</div></div>'
      );
    }

    return (
      '<div class="stats" style="margin-bottom:1.5rem">' +
      stat('Listings', items.length) +
      stat('Awaiting review', pending) +
      stat('Open claims', pendingClaims) +
      stat('Returned', returned) +
      stat('Members', LF.getUsers().length) +
      '</div>'
    );
  }

  function pendingView() {
    var items = LF.getItems().filter(function (i) {
      return !i.approved;
    });

    if (!items.length) {
      return (
        '<div class="empty">' +
        '<div class="empty__icon">&#9989;</div>' +
        '<h3>Nothing waiting for review</h3>' +
        '<p>New listings will show up here when auto-approval is turned off.</p>' +
        '</div>'
      );
    }

    return (
      '<div class="panel"><div class="panel__body--flush"><ul class="rowlist">' +
      items
        .map(function (item) {
          return (
            '<li>' +
            '<div class="rowlist__main">' +
            '<div class="rowlist__title">' +
            '<a href="item.html?id=' +
            esc(item.id) +
            '">' +
            esc(item.title) +
            '</a>' +
            UI.typeBadge(item) +
            '</div>' +
            '<div class="rowlist__sub">' +
            esc(item.category) +
            ' &middot; ' +
            esc(item.location) +
            ' &middot; by ' +
            esc(item.ownerName) +
            ' &middot; ' +
            UI.timeAgo(item.createdAt) +
            '</div>' +
            '<div class="rowlist__sub" style="margin-top:.3rem">' +
            esc(item.description).slice(0, 150) +
            (item.description.length > 150 ? '…' : '') +
            '</div>' +
            '</div>' +
            '<div class="rowlist__actions">' +
            '<button class="btn btn--success btn--sm" data-approve="' +
            esc(item.id) +
            '">Approve</button>' +
            '<button class="btn btn--danger btn--sm" data-delete="' +
            esc(item.id) +
            '">Reject</button>' +
            '</div>' +
            '</li>'
          );
        })
        .join('') +
      '</ul></div></div>'
    );
  }

  function listingsView() {
    var items = LF.getItems();

    if (!items.length) {
      return '<div class="empty"><h3>No listings yet</h3><p>The board is empty.</p></div>';
    }

    return (
      '<div class="panel"><div class="table-wrap"><table class="data">' +
      '<thead><tr>' +
      '<th>Item</th><th>Type</th><th>Category</th><th>Posted by</th>' +
      '<th>Status</th><th>Visibility</th><th>Actions</th>' +
      '</tr></thead><tbody>' +
      items
        .map(function (item) {
          return (
            '<tr>' +
            '<td><a href="item.html?id=' +
            esc(item.id) +
            '">' +
            esc(item.title) +
            '</a>' +
            '<div class="small muted">' +
            esc(item.location) +
            ' &middot; ' +
            UI.timeAgo(item.createdAt) +
            '</div></td>' +
            '<td class="nowrap">' +
            UI.typeBadge(item) +
            '</td>' +
            '<td class="nowrap small">' +
            esc(item.category) +
            '</td>' +
            '<td class="nowrap small">' +
            esc(item.ownerName) +
            '</td>' +
            '<td class="nowrap">' +
            (UI.statusBadge(item) || '<span class="small muted">Open</span>') +
            '</td>' +
            '<td class="nowrap">' +
            (item.approved
              ? '<span class="badge badge--approved">Live</span>'
              : '<span class="badge badge--pending">Hidden</span>') +
            '</td>' +
            '<td><div class="table-actions">' +
            (item.approved
              ? '<button class="btn btn--ghost btn--sm" data-hide="' + esc(item.id) + '">Hide</button>'
              : '<button class="btn btn--success btn--sm" data-approve="' + esc(item.id) + '">Approve</button>') +
            '<button class="btn btn--danger btn--sm" data-delete="' +
            esc(item.id) +
            '">Delete</button>' +
            '</div></td>' +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>'
    );
  }

  function usersView() {
    var me = LF.currentUser();

    return (
      '<div class="panel"><div class="table-wrap"><table class="data">' +
      '<thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead><tbody>' +
      LF.getUsers()
        .map(function (user) {
          var isMe = me && user.id === me.id;
          var posts = LF.getItems().filter(function (i) {
            return i.ownerId === user.id;
          }).length;
          return (
            '<tr>' +
            '<td><strong>' +
            esc(user.name) +
            '</strong>' +
            (isMe ? ' <span class="small muted">(you)</span>' : '') +
            '<div class="small muted">' +
            posts +
            ' listing(s)</div></td>' +
            '<td class="small">' +
            esc(user.email) +
            '</td>' +
            '<td><span class="badge badge--' +
            (user.role === 'admin' ? 'admin' : 'user') +
            '">' +
            (user.role === 'admin' ? 'Moderator' : 'Student') +
            '</span></td>' +
            '<td class="small nowrap">' +
            UI.formatDate(user.createdAt) +
            '</td>' +
            '<td><div class="table-actions">' +
            (isMe
              ? '<span class="small muted">—</span>'
              : '<button class="btn btn--ghost btn--sm" data-role="' +
                esc(user.id) +
                '">' +
                (user.role === 'admin' ? 'Make student' : 'Make moderator') +
                '</button>' +
                '<button class="btn btn--danger btn--sm" data-deluser="' +
                esc(user.id) +
                '">Remove</button>') +
            '</div></td>' +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>'
    );
  }

  function settingsView() {
    var settings = LF.getSettings();

    return (
      '<div class="panel">' +
      '<div class="panel__head"><h2>Board settings</h2></div>' +
      '<div class="panel__body stack">' +
      '<label class="choice" style="align-items:flex-start">' +
      '<input type="checkbox" id="autoApprove"' +
      (settings.autoApprove ? ' checked' : '') +
      '>' +
      '<span class="choice__dot" aria-hidden="true"></span>' +
      '<span class="choice__text"><b>Auto-approve new listings</b>' +
      'Publish posts immediately. Turn this off to hold every new listing for review — ' +
      'useful during exam weeks or after a spam wave.</span>' +
      '</label>' +
      '<hr class="divider">' +
      '<div>' +
      '<h3 style="font-size:1rem">Export data</h3>' +
      '<p class="small muted" style="margin:.3rem 0 .7rem">Download every listing as JSON — handy for a report or as a backup before resetting.</p>' +
      '<button class="btn btn--ghost btn--sm" id="exportBtn">Download listings.json</button>' +
      '</div>' +
      '<hr class="divider">' +
      '<div>' +
      '<h3 style="font-size:1rem;color:var(--red)">Danger zone</h3>' +
      '<p class="small muted" style="margin:.3rem 0 .7rem">' +
      'Reset wipes all listings, accounts and claims, then restores the demo data. ' +
      'You will be logged out.</p>' +
      '<button class="btn btn--danger btn--sm" id="resetBtn">Reset demo data</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  window.AdminViews = {
    statsView: statsView,
    pendingView: pendingView,
    listingsView: listingsView,
    usersView: usersView,
    settingsView: settingsView
  };
})();
