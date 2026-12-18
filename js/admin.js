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
  var state = { items: [], users: [], settings: { autoApprove: true } };

  function forbidden() {
    root.innerHTML =
      '<div class="empty">' +
      '<div class="empty__icon">&#128274;</div>' +
      '<h3>Moderator access required</h3>' +
      '<p>Sign in with a moderator account to open the moderation panel.</p>' +
      '<a class="btn btn--primary" href="login.html?next=admin.html">Log in</a>' +
      '</div>';
  }

  function bindAction(selector, action, message) {
    root.querySelectorAll(selector).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        try {
          await action(btn);
          UI.toast(message, 'ok');
          await render();
        } catch (err) {
          btn.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    });
  }

  async function render() {
    if (!LF.isAdmin()) {
      forbidden();
      return;
    }

    try {
      var loaded = await Promise.all([LF.getItems(), LF.getUsers(), LF.getSettings()]);
      state.items = loaded[0];
      state.users = loaded[1];
      state.settings = loaded[2];
    } catch (err) {
      UI.toast(err.message, 'err');
      return;
    }

    var tabs = [
      [
        'pending',
        'Awaiting review',
        state.items.filter(function (i) {
          return !i.approved;
        }).length
      ],
      ['listings', 'All listings', null],
      ['users', 'Members', null],
      ['settings', 'Settings', null]
    ];

    var body =
      tab === 'pending'
        ? V.pendingView(state.items)
        : tab === 'listings'
          ? V.listingsView(state.items)
          : tab === 'users'
            ? V.usersView(state.users, state.items, LF.currentUser())
            : V.settingsView(state.settings);

    root.innerHTML =
      V.statsView(state.items, state.users) +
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

    bindAction(
      '[data-approve]',
      function (btn) {
        return LF.updateItem(btn.dataset.approve, { approved: true });
      },
      'Listing approved and published.'
    );
    bindAction(
      '[data-hide]',
      function (btn) {
        return LF.updateItem(btn.dataset.hide, { approved: false });
      },
      'Listing hidden from the board.'
    );
    bindAction(
      '[data-delete]',
      function (btn) {
        if (!confirm('Delete this listing permanently?')) return Promise.resolve();
        return LF.deleteItem(btn.dataset.delete);
      },
      'Listing deleted.'
    );
    bindAction(
      '[data-role]',
      function (btn) {
        var user = state.users.find(function (u) {
          return u.id === btn.dataset.role;
        });
        if (!user) return Promise.resolve();
        return LF.updateUser(user.id, { role: user.role === 'admin' ? 'user' : 'admin' });
      },
      'Role updated.'
    );
    bindAction(
      '[data-deluser]',
      function (btn) {
        var me = LF.currentUser();
        if (me && me.id === btn.dataset.deluser) return Promise.resolve();
        var user = state.users.find(function (u) {
          return u.id === btn.dataset.deluser;
        });
        if (!user) return Promise.resolve();
        if (!confirm('Remove ' + user.name + '? Their listings stay on the board but they lose access.')) {
          return Promise.resolve();
        }
        return LF.deleteUser(user.id);
      },
      'Member removed.'
    );

    var auto = document.getElementById('autoApprove');
    if (auto) {
      auto.addEventListener('change', async function () {
        auto.disabled = true;
        try {
          var settings = await LF.saveSettings({ autoApprove: auto.checked });
          state.settings = settings;
          UI.toast('Auto-approval ' + (auto.checked ? 'enabled' : 'disabled') + '.', 'ok');
        } catch (err) {
          auto.checked = !auto.checked;
          UI.toast(err.message, 'err');
        } finally {
          auto.disabled = false;
        }
      });
    }

    var exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var data = {
          exportedAt: new Date().toISOString(),
          listings: state.items,
          members: state.users.map(function (u) {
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
      resetBtn.addEventListener('click', async function () {
        if (!confirm('Reset everything and restore the demo data? You will be logged out.')) return;
        resetBtn.disabled = true;
        try {
          await LF.resetAll();
          UI.toast('Demo data restored.');
          setTimeout(function () {
            location.href = 'index.html';
          }, 600);
        } catch (err) {
          resetBtn.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    }
  }

  async function init() {
    await LF.ready;
    UI.renderNav();
    document.getElementById('year').textContent = new Date().getFullYear();
    await render();
  }

  init();
})();
