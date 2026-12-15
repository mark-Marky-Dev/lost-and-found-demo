/* =========================================================================
   admin.js — moderation panel (admins only)
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var esc = UI.esc;

  var root = document.getElementById('adminRoot');
  var tab = 'pending';

  function forbidden() {
    root.innerHTML =
      '<div class="empty">' +
        '<div class="empty__icon">&#128274;</div>' +
        '<h3>Moderator access required</h3>' +
        '<p>Sign in with a moderator account to open the moderation panel.</p>' +
        '<a class="btn btn--primary" href="login.html?next=admin.html">Log in</a>' +
      '</div>';
  }

  /* --------------------------------------------------------------- stats */

  function statsView() {
    var items = LF.getItems();
    var pending = items.filter(function (i) { return !i.approved; }).length;
    var pendingClaims = items.reduce(function (n, i) {
      return n + i.claims.filter(function (c) { return c.status === 'pending'; }).length;
    }, 0);
    var returned = items.filter(function (i) { return i.status === 'resolved'; }).length;

    function stat(label, value, cls) {
      return '<div class="stat"><div class="stat__label">' + label + '</div>' +
        '<div class="stat__value ' + (cls || '') + '">' + value + '</div></div>';
    }

    return '<div class="stats" style="margin-bottom:1.5rem">' +
      stat('Listings', items.length) +
      stat('Awaiting review', pending) +
      stat('Open claims', pendingClaims) +
      stat('Returned', returned) +
      stat('Members', LF.getUsers().length) +
    '</div>';
  }

  /* ------------------------------------------------------------- pending */

  function pendingView() {
    var items = LF.getItems().filter(function (i) { return !i.approved; });

    if (!items.length) {
      return '<div class="empty">' +
        '<div class="empty__icon">&#9989;</div>' +
        '<h3>Nothing waiting for review</h3>' +
        '<p>New listings will show up here when auto-approval is turned off.</p>' +
      '</div>';
    }

    return '<div class="panel"><div class="panel__body--flush"><ul class="rowlist">' +
      items.map(function (item) {
        return '<li>' +
          '<div class="rowlist__main">' +
            '<div class="rowlist__title">' +
              '<a href="item.html?id=' + esc(item.id) + '">' + esc(item.title) + '</a>' +
              UI.typeBadge(item) +
            '</div>' +
            '<div class="rowlist__sub">' + esc(item.category) + ' &middot; ' + esc(item.location) +
              ' &middot; by ' + esc(item.ownerName) + ' &middot; ' + UI.timeAgo(item.createdAt) + '</div>' +
            '<div class="rowlist__sub" style="margin-top:.3rem">' +
              esc(item.description).slice(0, 150) + (item.description.length > 150 ? '…' : '') + '</div>' +
          '</div>' +
          '<div class="rowlist__actions">' +
            '<button class="btn btn--success btn--sm" data-approve="' + esc(item.id) + '">Approve</button>' +
            '<button class="btn btn--danger btn--sm" data-delete="' + esc(item.id) + '">Reject</button>' +
          '</div>' +
        '</li>';
      }).join('') +
    '</ul></div></div>';
  }

  /* -------------------------------------------------------------- listings */

  function listingsView() {
    var items = LF.getItems();

    if (!items.length) {
      return '<div class="empty"><h3>No listings yet</h3><p>The board is empty.</p></div>';
    }

    return '<div class="panel"><div class="table-wrap"><table class="data">' +
      '<thead><tr>' +
        '<th>Item</th><th>Type</th><th>Category</th><th>Posted by</th>' +
        '<th>Status</th><th>Visibility</th><th>Actions</th>' +
      '</tr></thead><tbody>' +
      items.map(function (item) {
        return '<tr>' +
          '<td><a href="item.html?id=' + esc(item.id) + '">' + esc(item.title) + '</a>' +
            '<div class="small muted">' + esc(item.location) + ' &middot; ' + UI.timeAgo(item.createdAt) + '</div></td>' +
          '<td class="nowrap">' + UI.typeBadge(item) + '</td>' +
          '<td class="nowrap small">' + esc(item.category) + '</td>' +
          '<td class="nowrap small">' + esc(item.ownerName) + '</td>' +
          '<td class="nowrap">' + (UI.statusBadge(item) || '<span class="small muted">Open</span>') + '</td>' +
          '<td class="nowrap">' +
            (item.approved
              ? '<span class="badge badge--approved">Live</span>'
              : '<span class="badge badge--pending">Hidden</span>') +
          '</td>' +
          '<td><div class="table-actions">' +
            (item.approved
              ? '<button class="btn btn--ghost btn--sm" data-hide="' + esc(item.id) + '">Hide</button>'
              : '<button class="btn btn--success btn--sm" data-approve="' + esc(item.id) + '">Approve</button>') +
            '<button class="btn btn--danger btn--sm" data-delete="' + esc(item.id) + '">Delete</button>' +
          '</div></td>' +
        '</tr>';
      }).join('') +
    '</tbody></table></div></div>';
  }

  /* ----------------------------------------------------------------- users */

  function usersView() {
    var me = LF.currentUser();

    return '<div class="panel"><div class="table-wrap"><table class="data">' +
      '<thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead><tbody>' +
      LF.getUsers().map(function (user) {
        var isMe = me && user.id === me.id;
        var posts = LF.getItems().filter(function (i) { return i.ownerId === user.id; }).length;
        return '<tr>' +
          '<td><strong>' + esc(user.name) + '</strong>' + (isMe ? ' <span class="small muted">(you)</span>' : '') +
            '<div class="small muted">' + posts + ' listing(s)</div></td>' +
          '<td class="small">' + esc(user.email) + '</td>' +
          '<td><span class="badge badge--' + (user.role === 'admin' ? 'admin' : 'user') + '">' +
            (user.role === 'admin' ? 'Moderator' : 'Student') + '</span></td>' +
          '<td class="small nowrap">' + UI.formatDate(user.createdAt) + '</td>' +
          '<td><div class="table-actions">' +
            (isMe ? '<span class="small muted">—</span>' :
              '<button class="btn btn--ghost btn--sm" data-role="' + esc(user.id) + '">' +
                (user.role === 'admin' ? 'Make student' : 'Make moderator') + '</button>' +
              '<button class="btn btn--danger btn--sm" data-deluser="' + esc(user.id) + '">Remove</button>') +
          '</div></td>' +
        '</tr>';
      }).join('') +
    '</tbody></table></div></div>';
  }

  /* -------------------------------------------------------------- settings */

  function settingsView() {
    var settings = LF.getSettings();

    return '<div class="panel">' +
      '<div class="panel__head"><h2>Board settings</h2></div>' +
      '<div class="panel__body stack">' +
        '<label class="choice" style="align-items:flex-start">' +
          '<input type="checkbox" id="autoApprove"' + (settings.autoApprove ? ' checked' : '') + '>' +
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
    '</div>';
  }

  /* --------------------------------------------------------------- render */

  function render() {
    if (!LF.isAdmin()) { forbidden(); return; }

    var tabs = [
      ['pending', 'Awaiting review', LF.getItems().filter(function (i) { return !i.approved; }).length],
      ['listings', 'All listings', null],
      ['users', 'Members', null],
      ['settings', 'Settings', null]
    ];

    var body = tab === 'pending' ? pendingView()
      : tab === 'listings' ? listingsView()
      : tab === 'users' ? usersView()
      : settingsView();

    root.innerHTML =
      statsView() +
      '<div class="filter-chips" role="tablist" aria-label="Admin sections">' +
        tabs.map(function (t) {
          return '<button type="button" class="chip" data-tab="' + t[0] + '"' +
            ' aria-pressed="' + (tab === t[0] ? 'true' : 'false') + '">' + t[1] +
            (t[2] ? '<span class="chip__count">' + t[2] + '</span>' : '') + '</button>';
        }).join('') +
      '</div>' +
      body;

    wire();
  }

  function wire() {
    root.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        tab = btn.dataset.tab;
        render();
      });
    });

    root.querySelectorAll('[data-approve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.updateItem(btn.dataset.approve, { approved: true });
        UI.toast('Listing approved and published.', 'ok');
        render();
      });
    });

    root.querySelectorAll('[data-hide]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.updateItem(btn.dataset.hide, { approved: false });
        UI.toast('Listing hidden from the board.');
        render();
      });
    });

    root.querySelectorAll('[data-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!confirm('Delete this listing permanently?')) return;
        LF.deleteItem(btn.dataset.delete);
        UI.toast('Listing deleted.');
        render();
      });
    });

    root.querySelectorAll('[data-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var user = LF.getUsers().filter(function (u) { return u.id === btn.dataset.role; })[0];
        if (!user) return;
        LF.updateUser(user.id, { role: user.role === 'admin' ? 'user' : 'admin' });
        UI.toast('Role updated for ' + user.name + '.', 'ok');
        render();
      });
    });

    root.querySelectorAll('[data-deluser]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var me = LF.currentUser();
        if (me && me.id === btn.dataset.deluser) return;
        var user = LF.getUsers().filter(function (u) { return u.id === btn.dataset.deluser; })[0];
        if (!user) return;
        if (!confirm('Remove ' + user.name + '? Their listings stay on the board but they lose access.')) return;
        LF.deleteUser(user.id);
        UI.toast('Member removed.');
        render();
      });
    });

    var auto = document.getElementById('autoApprove');
    if (auto) {
      auto.addEventListener('change', function () {
        LF.saveSettings({ autoApprove: auto.checked });
        UI.toast('Auto-approval ' + (auto.checked ? 'enabled' : 'disabled') + '.', 'ok');
      });
    }

    var exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var data = {
          exportedAt: new Date().toISOString(),
          listings: LF.getItems(),
          members: LF.getUsers().map(function (u) {
            return { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt };
          })
        };
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'campus-lost-and-found.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        UI.toast('Export downloaded.', 'ok');
      });
    }

    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (!confirm('Reset everything and restore the demo data? You will be logged out.')) return;
        LF.resetAll();
        UI.toast('Demo data restored.');
        setTimeout(function () { location.href = 'index.html'; }, 600);
      });
    }
  }

  /* ---------------------------------------------------------------- init */

  UI.renderNav();
  document.getElementById('year').textContent = new Date().getFullYear();
  render();
})();
