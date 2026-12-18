/* =========================================================================
   admin.js — moderation panel (admins only)
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var V = window.AdminViews;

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

  function render() {
    if (!LF.isAdmin()) {
      forbidden();
      return;
    }

    var tabs = [
      [
        'pending',
        'Awaiting review',
        LF.getItems().filter(function (i) {
          return !i.approved;
        }).length
      ],
      ['listings', 'All listings', null],
      ['users', 'Members', null],
      ['settings', 'Settings', null]
    ];

    var body =
      tab === 'pending'
        ? V.pendingView()
        : tab === 'listings'
          ? V.listingsView()
          : tab === 'users'
            ? V.usersView()
            : V.settingsView();

    root.innerHTML =
      V.statsView() +
      '<div class="filter-chips" role="tablist" aria-label="Admin sections">' +
      tabs
        .map(function (t) {
          return (
            '<button type="button" class="chip" data-tab="' +
            t[0] +
            '" aria-pressed="' +
            (tab === t[0] ? 'true' : 'false') +
            '">' +
            t[1] +
            (t[2] ? '<span class="chip__count">' + t[2] + '</span>' : '') +
            '</button>'
          );
        })
        .join('') +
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
        var user = LF.getUsers().find(function (u) {
          return u.id === btn.dataset.role;
        });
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
        var user = LF.getUsers().find(function (u) {
          return u.id === btn.dataset.deluser;
        });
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
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 1000);
        UI.toast('Export downloaded.', 'ok');
      });
    }

    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (!confirm('Reset everything and restore the demo data? You will be logged out.')) return;
        LF.resetAll();
        UI.toast('Demo data restored.');
        setTimeout(function () {
          location.href = 'index.html';
        }, 600);
      });
    }
  }

  UI.renderNav();
  document.getElementById('year').textContent = new Date().getFullYear();
  render();
})();
