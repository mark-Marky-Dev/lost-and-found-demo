/* =========================================================================
   account.js — the signed-in user's dashboard
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var V = window.AccountViews;
  var esc = UI.esc;

  var root = document.getElementById('accountRoot');
  var tab = 'posts';

  function myClaimsSent(user, items) {
    var sent = [];
    items.forEach(function (item) {
      (item.claims || []).forEach(function (claim) {
        if (claim.userId === user.id) sent.push({ item: item, claim: claim });
      });
    });

    if (!sent.length) {
      return V.emptyBox(
        '&#128269;',
        'You have not claimed anything',
        'Found a listing that might be yours? Open it and send a claim with proof of ownership.'
      );
    }

    return (
      '<div class="panel"><div class="panel__body--flush"><ul class="rowlist">' +
      sent
        .map(function (row) {
          return (
            '<li>' +
            '<div class="rowlist__main">' +
            '<div class="rowlist__title">' +
            '<a href="item.html?id=' +
            esc(row.item.id) +
            '">' +
            esc(row.item.title) +
            '</a>' +
            '<span class="badge badge--' +
            esc(row.claim.status) +
            '">' +
            esc(row.claim.status) +
            '</span>' +
            '</div>' +
            '<div class="rowlist__sub">Claimed ' +
            UI.timeAgo(row.claim.createdAt) +
            ' &middot; ' +
            esc(row.item.location) +
            '</div>' +
            '</div>' +
            '<div class="rowlist__actions">' +
            '<a class="btn btn--ghost btn--sm" href="item.html?id=' +
            esc(row.item.id) +
            '">View listing</a>' +
            '</div>' +
            '</li>'
          );
        })
        .join('') +
      '</ul></div></div>'
    );
  }

  function renderLoggedOut() {
    root.innerHTML =
      '<div class="empty" style="margin-top:2rem">' +
      '<div class="empty__icon">&#128274;</div>' +
      '<h3>Please log in</h3>' +
      '<p>Your posts and claims live in your account.</p>' +
      '<a class="btn btn--primary" href="login.html?next=account.html">Log in</a>' +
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
    var user = LF.currentUser();
    if (!user) {
      renderLoggedOut();
      return;
    }

    var items;
    try {
      items = await LF.getItems();
    } catch (err) {
      UI.toast(err.message, 'err');
      return;
    }

    var body =
      tab === 'posts'
        ? V.myPosts(user, items)
        : tab === 'received'
          ? V.myClaimsReceived(user, items)
          : myClaimsSent(user, items);

    root.innerHTML = V.header(user, items) + V.tabsView(user, tab, items) + body;

    root.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        tab = btn.dataset.tab;
        render();
      });
    });

    bindAction(
      '[data-resolve]',
      function (btn) {
        return LF.updateItem(btn.dataset.resolve, { status: 'resolved' });
      },
      'Marked as returned.'
    );
    bindAction(
      '[data-reopen]',
      function (btn) {
        return LF.updateItem(btn.dataset.reopen, { status: 'open' });
      },
      'Listing reopened.'
    );
    bindAction(
      '[data-delete]',
      function (btn) {
        if (!confirm('Delete this listing permanently? This cannot be undone.')) return Promise.resolve();
        return LF.deleteItem(btn.dataset.delete);
      },
      'Listing deleted.'
    );
    bindAction(
      '[data-approve]',
      function (btn) {
        var parts = btn.dataset.approve.split('|');
        return LF.respondToClaim(parts[0], parts[1], 'approve');
      },
      'Claim approved.'
    );
    bindAction(
      '[data-decline]',
      function (btn) {
        var parts = btn.dataset.decline.split('|');
        return LF.respondToClaim(parts[0], parts[1], 'decline');
      },
      'Claim declined.'
    );
  }

  async function init() {
    await LF.ready;
    UI.renderNav();
    document.getElementById('year').textContent = new Date().getFullYear();
    await render();
  }

  init();
})();
