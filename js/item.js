/* =========================================================================
   item.js — listing detail page, contact card and claim workflow
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var V = window.ItemViews;
  var esc = UI.esc;

  var root = document.getElementById('itemRoot');
  var itemId = new URLSearchParams(location.search).get('id');

  async function reload() {
    var item;
    try {
      item = await LF.getItem(itemId);
    } catch (err) {
      UI.toast(err.message, 'err');
      V.showMissing();
      return;
    }
    if (!item || !LF.isVisible(item)) {
      V.showMissing();
      return;
    }
    render(item);
  }

  function render(item) {
    var user = LF.currentUser();
    var isOwner = !!user && user.id === item.ownerId;
    var posted = new URLSearchParams(location.search).get('posted') === '1';

    var mediaClass = item.photo ? 'detail__media' : 'detail__media detail__media--empty';
    var media = item.photo
      ? '<div class="' +
        mediaClass +
        '"><img src="' +
        esc(item.photo) +
        '" alt="Photo of ' +
        esc(item.title) +
        '"></div>'
      : '<div class="' + mediaClass + '"><span aria-hidden="true">' + UI.emoji(item.category) + '</span></div>';

    var notices = '';
    if (posted) {
      notices +=
        '<div class="notice notice--ok" style="margin-bottom:1.15rem"><b>Your listing is live.</b> ' +
        '<span>You can manage it from <a href="account.html">My posts</a>.</span></div>';
    }
    if (!item.approved) {
      notices +=
        '<div class="notice notice--warn" style="margin-bottom:1.15rem"><b>Awaiting review.</b> ' +
        '<span>Only you and moderators can see this listing right now.</span></div>';
    }

    var ownerActions = '';
    if (isOwner) {
      ownerActions = '<p class="small muted" style="margin-top:1.15rem">This is your listing.</p>';
    }

    root.innerHTML =
      notices +
      V.adminBar(item) +
      '<article class="detail">' +
      '<div>' +
      media +
      '<div style="margin-top:1.4rem">' +
      '<div class="detail__badges">' +
      UI.typeBadge(item) +
      UI.statusBadge(item) +
      '<span class="pill">' +
      esc(item.category) +
      '</span>' +
      '</div>' +
      '<h1>' +
      esc(item.title) +
      '</h1>' +
      '<p class="small muted" style="margin-top:.4rem">Posted ' +
      UI.timeAgo(item.createdAt) +
      ' by ' +
      esc(item.ownerName) +
      '</p>' +
      '<p class="detail__body">' +
      esc(item.description) +
      '</p>' +
      '<dl class="detail__meta">' +
      '<div><dt>' +
      (item.type === 'lost' ? 'Date lost' : 'Date found') +
      '</dt><dd>' +
      UI.formatDate(item.date) +
      '</dd></div>' +
      '<div><dt>Location</dt><dd>' +
      esc(item.location) +
      '</dd></div>' +
      '<div><dt>Category</dt><dd>' +
      esc(item.category) +
      '</dd></div>' +
      '<div><dt>Status</dt><dd>' +
      (item.status === 'resolved' ? 'Returned to owner' : item.status === 'claimed' ? 'Claim approved' : 'Open') +
      '</dd></div>' +
      '</dl>' +
      ownerActions +
      '</div>' +
      '</div>' +
      '<aside>' +
      V.contactBox(item) +
      V.claimForm(item) +
      (isOwner ? V.ownerPanel(item) : '') +
      '<div class="notice notice--warn" style="margin-top:1.15rem">' +
      '<b>Stay safe.</b><span>Meet in a busy campus location and verify ownership before handing anything over.</span>' +
      '</div>' +
      '</aside>' +
      '</article>';

    wire(item);
  }

  function bindAction(selector, action, message) {
    var btn = root.querySelector(selector);
    if (!btn) return;
    btn.addEventListener('click', async function () {
      btn.disabled = true;
      try {
        await action();
        UI.toast(message, 'ok');
        await reload();
      } catch (err) {
        btn.disabled = false;
        UI.toast(err.message, 'err');
      }
    });
  }

  function wire(item) {
    var claimFormEl = document.getElementById('claimForm');
    if (claimFormEl) {
      claimFormEl.addEventListener('submit', async function (e) {
        e.preventDefault();
        var form = e.currentTarget;
        var button = form.querySelector('button[type="submit"]');
        var msg = document.getElementById('claimMsg').value.trim();
        if (msg.length < 10) {
          UI.toast('Please add a little more detail to your claim.', 'warn');
          return;
        }
        button.disabled = true;
        try {
          await LF.addClaim(item.id, msg);
          UI.toast('Claim sent to the poster.', 'ok');
          await reload();
        } catch (err) {
          button.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    }

    root.querySelectorAll('[data-approve]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        try {
          await LF.respondToClaim(item.id, btn.dataset.approve, 'approve');
          UI.toast('Claim approved — the item is now marked as claimed.', 'ok');
          await reload();
        } catch (err) {
          btn.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    });

    root.querySelectorAll('[data-decline]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        try {
          await LF.respondToClaim(item.id, btn.dataset.decline, 'decline');
          UI.toast('Claim declined.');
          await reload();
        } catch (err) {
          btn.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    });

    bindAction(
      '[data-resolve]',
      function () {
        return LF.updateItem(item.id, { status: 'resolved' });
      },
      'Marked as returned.'
    );

    bindAction(
      '[data-reopen]',
      function () {
        return LF.updateItem(item.id, { status: 'open' });
      },
      'Listing is open again.'
    );

    bindAction(
      '[data-hide]',
      function () {
        return LF.updateItem(item.id, { approved: false });
      },
      'Listing hidden from the board.'
    );

    bindAction(
      '[data-approve-post]',
      function () {
        return LF.updateItem(item.id, { approved: true });
      },
      'Listing approved.'
    );

    var del = root.querySelector('[data-delete]');
    if (del) {
      del.addEventListener('click', async function () {
        if (!confirm('Delete this listing permanently?')) return;
        del.disabled = true;
        try {
          await LF.deleteItem(item.id);
          UI.toast('Listing deleted.');
          setTimeout(function () {
            location.href = 'account.html';
          }, 400);
        } catch (err) {
          del.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    }
  }

  async function init() {
    await LF.ready;
    UI.renderNav();
    document.getElementById('year').textContent = new Date().getFullYear();
    await reload();
  }

  init();
})();
