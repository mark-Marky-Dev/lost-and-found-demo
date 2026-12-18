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

  function myClaimsSent(user) {
    var sent = [];
    LF.getItems().forEach(function (item) {
      item.claims.forEach(function (claim) {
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

  function render() {
    var user = LF.currentUser();
    if (!user) {
      root.innerHTML =
        '<div class="empty" style="margin-top:2rem">' +
        '<div class="empty__icon">&#128274;</div>' +
        '<h3>Please log in</h3>' +
        '<p>Your posts and claims live in your account.</p>' +
        '<a class="btn btn--primary" href="login.html?next=account.html">Log in</a>' +
        '</div>';
      return;
    }

    var body = tab === 'posts' ? V.myPosts(user) : tab === 'received' ? V.myClaimsReceived(user) : myClaimsSent(user);

    root.innerHTML = V.header(user) + V.tabsView(user, tab) + body;

    root.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        tab = btn.dataset.tab;
        render();
      });
    });

    root.querySelectorAll('[data-resolve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.updateItem(btn.dataset.resolve, { status: 'resolved' });
        UI.toast('Marked as returned.', 'ok');
        render();
      });
    });
    root.querySelectorAll('[data-reopen]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.updateItem(btn.dataset.reopen, { status: 'open', claimedBy: '' });
        UI.toast('Listing reopened.');
        render();
      });
    });
    root.querySelectorAll('[data-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!confirm('Delete this listing permanently? This cannot be undone.')) return;
        LF.deleteItem(btn.dataset.delete);
        UI.toast('Listing deleted.');
        render();
      });
    });

    root.querySelectorAll('[data-approve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.dataset.approve.split('|');
        LF.respondToClaim(parts[0], parts[1], 'approve');
        UI.toast('Claim approved.', 'ok');
        render();
      });
    });
    root.querySelectorAll('[data-decline]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.dataset.decline.split('|');
        LF.respondToClaim(parts[0], parts[1], 'decline');
        UI.toast('Claim declined.');
        render();
      });
    });
  }

  UI.renderNav();
  document.getElementById('year').textContent = new Date().getFullYear();
  render();
})();
