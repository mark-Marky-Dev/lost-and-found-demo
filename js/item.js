/* =========================================================================
   item.js — listing detail page, contact card and claim workflow
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var esc = UI.esc;

  var root = document.getElementById('itemRoot');
  var itemId = new URLSearchParams(location.search).get('id');

  function reload() {
    var item = LF.getItem(itemId);
    if (!item || !LF.isVisible(item)) {
      renderMissing();
      return;
    }
    render(item);
  }

  function renderMissing() {
    root.innerHTML =
      '<div class="empty">' +
        '<div class="empty__icon">&#128533;</div>' +
        '<h3>This listing is not available</h3>' +
        '<p>It may have been removed, or it is still waiting for moderator approval.</p>' +
        '<a class="btn btn--primary" href="index.html">Browse the board</a>' +
      '</div>';
  }

  /* ------------------------------------------------------------- pieces */

  function contactBox(item) {
    var user = LF.currentUser();

    if (!user) {
      return '<div class="contact-box">' +
        '<h3>Contact details</h3>' +
        '<p class="small muted" style="margin-bottom:.7rem">Log in to see who posted this and to send a claim.</p>' +
        '<a class="btn btn--primary btn--sm" href="login.html?next=' +
          encodeURIComponent('item.html?id=' + item.id) + '">Log in to contact</a>' +
      '</div>';
    }

    var lines = '<li><strong>Posted by</strong> ' + esc(item.contactName || item.ownerName) + '</li>' +
      '<li><strong>Email</strong> <a href="mailto:' + esc(item.contactEmail) + '">' + esc(item.contactEmail) + '</a></li>';

    if (item.contactPhone) {
      lines += '<li><strong>Phone</strong> <a href="tel:' + esc(item.contactPhone.replace(/[^\d+]/g, '')) + '">' +
        esc(item.contactPhone) + '</a></li>';
    }

    return '<div class="contact-box"><h3>Contact details</h3><ul>' + lines + '</ul></div>';
  }

  function claimList(item, canModerate) {
    if (!item.claims.length) {
      return '<p class="small muted">No claims yet. When someone claims this item, you can approve or decline them here.</p>';
    }

    return '<div>' + item.claims.map(function (claim) {
      var actions = '';
      if (claim.status === 'pending' && canModerate && item.status !== 'resolved') {
        actions =
          '<div class="claim__actions">' +
            '<button class="btn btn--success btn--sm" data-approve="' + esc(claim.id) + '">Approve claim</button>' +
            '<button class="btn btn--danger btn--sm" data-decline="' + esc(claim.id) + '">Decline</button>' +
          '</div>';
      }
      return '<div class="claim">' +
        '<div class="claim__head">' +
          '<span class="avatar">' + esc(UI.initials(claim.userName)) + '</span>' +
          '<span class="claim__who">' + esc(claim.userName) + '</span>' +
          '<span class="badge badge--' + esc(claim.status) + '">' + esc(claim.status) + '</span>' +
          '<span class="claim__time">' + UI.timeAgo(claim.createdAt) + '</span>' +
        '</div>' +
        (claim.message ? '<p class="claim__msg">' + esc(claim.message) + '</p>' : '') +
        actions +
      '</div>';
    }).join('') + '</div>';
  }

  function ownerPanel(item) {
    return '<div class="panel" style="margin-top:1.15rem">' +
      '<div class="panel__head"><h2>Claims on your listing</h2></div>' +
      '<div class="panel__body--flush">' + claimList(item, true) + '</div>' +
      '<div class="panel__body" style="border-top:1px solid var(--line-soft);display:flex;gap:.5rem;flex-wrap:wrap">' +
        (item.status === 'resolved'
          ? '<button class="btn btn--ghost btn--sm" data-reopen>Mark as open again</button>'
          : '<button class="btn btn--success btn--sm" data-resolve>Mark as returned</button>') +
        '<button class="btn btn--danger btn--sm" data-delete>Delete listing</button>' +
        '<span class="spacer"></span>' +
        '<span class="small muted" style="align-self:center">' + item.claims.length + ' total claim(s)</span>' +
      '</div>' +
    '</div>';
  }

  function claimForm(item) {
    var user = LF.currentUser();
    if (!user) return '';

    if (item.ownerId === user.id) return '';
    if (item.status === 'resolved') {
      return '<div class="notice notice--ok" style="margin-top:1.15rem"><b>This item has been returned.</b> ' +
        '<span>Thanks to everyone who helped track it down.</span></div>';
    }

    var mine = item.claims.filter(function (c) { return c.userId === user.id; })[0];
    if (mine) {
      var label = mine.status === 'approved' ? 'Your claim was approved — arrange a handover with the poster.'
        : mine.status === 'declined' ? 'Your claim was declined.'
        : 'Your claim is awaiting a response from the poster.';
      var kind = mine.status === 'approved' ? 'ok' : mine.status === 'declined' ? 'danger' : 'info';
      return '<div class="notice notice--' + kind + '" style="margin-top:1.15rem"><b>' + label + '</b></div>';
    }

    return '<div class="panel" style="margin-top:1.15rem">' +
      '<div class="panel__head"><h2>' + (item.type === 'found' ? 'Is this yours?' : 'Have you seen it?') + '</h2></div>' +
      '<div class="panel__body">' +
        '<form id="claimForm">' +
          '<div class="field">' +
            '<label for="claimMsg">Message to the poster <span class="req">*</span></label>' +
            '<textarea id="claimMsg" required minlength="10" maxlength="600" ' +
              'placeholder="Describe something only the owner would know — a scratch, the lock screen, what was inside…"></textarea>' +
            '<p class="hint">Include proof of ownership. Do not share your student ID number.</p>' +
          '</div>' +
          '<button class="btn btn--primary" type="submit">Send claim</button>' +
        '</form>' +
      '</div>' +
    '</div>';
  }

  function adminBar(item) {
    if (!LF.isAdmin()) return '';
    return '<div class="notice notice--info" style="margin-bottom:1.15rem">' +
      '<b>Moderator tools</b>' +
      '<span style="margin-left:auto;display:flex;gap:.4rem;flex-wrap:wrap">' +
        (item.approved
          ? '<button class="btn btn--ghost btn--sm" data-hide>Hide from board</button>'
          : '<button class="btn btn--success btn--sm" data-approve-post>Approve listing</button>') +
        '<a class="btn btn--ghost btn--sm" href="admin.html">Open admin panel</a>' +
      '</span>' +
    '</div>';
  }

  /* ------------------------------------------------------------- render */

  function render(item) {
    var user = LF.currentUser();
    var isOwner = !!user && user.id === item.ownerId;
    var posted = new URLSearchParams(location.search).get('posted') === '1';

    var mediaClass = item.photo ? 'detail__media' : 'detail__media detail__media--empty';
    var media = item.photo
      ? '<div class="' + mediaClass + '"><img src="' + esc(item.photo) + '" alt="Photo of ' + esc(item.title) + '"></div>'
      : '<div class="' + mediaClass + '"><span aria-hidden="true">' + UI.emoji(item.category) + '</span></div>';

    var notices = '';
    if (posted) {
      notices += '<div class="notice notice--ok" style="margin-bottom:1.15rem"><b>Your listing is live.</b> ' +
        '<span>You can manage it from <a href="account.html">My posts</a>.</span></div>';
    }
    if (!item.approved) {
      notices += '<div class="notice notice--warn" style="margin-bottom:1.15rem"><b>Awaiting review.</b> ' +
        '<span>Only you and moderators can see this listing right now.</span></div>';
    }

    var ownerActions = '';
    if (isOwner) {
      ownerActions = '<p class="small muted" style="margin-top:1.15rem">This is your listing.</p>';
    }

    root.innerHTML =
      notices +
      adminBar(item) +
      '<article class="detail">' +
        '<div>' +
          media +
          '<div style="margin-top:1.4rem">' +
            '<div class="detail__badges">' + UI.typeBadge(item) + UI.statusBadge(item) +
              '<span class="pill">' + esc(item.category) + '</span>' +
            '</div>' +
            '<h1>' + esc(item.title) + '</h1>' +
            '<p class="small muted" style="margin-top:.4rem">Posted ' + UI.timeAgo(item.createdAt) +
              ' by ' + esc(item.ownerName) + '</p>' +
            '<p class="detail__body">' + esc(item.description) + '</p>' +
            '<dl class="detail__meta">' +
              '<div><dt>' + (item.type === 'lost' ? 'Date lost' : 'Date found') + '</dt>' +
                '<dd>' + UI.formatDate(item.date) + '</dd></div>' +
              '<div><dt>Location</dt><dd>' + esc(item.location) + '</dd></div>' +
              '<div><dt>Category</dt><dd>' + esc(item.category) + '</dd></div>' +
              '<div><dt>Status</dt><dd>' +
                (item.status === 'resolved' ? 'Returned to owner'
                  : item.status === 'claimed' ? 'Claim approved' : 'Open') + '</dd></div>' +
            '</dl>' +
            ownerActions +
          '</div>' +
        '</div>' +
        '<aside>' +
          contactBox(item) +
          claimForm(item) +
          (isOwner ? ownerPanel(item) : '') +
          '<div class="notice notice--warn" style="margin-top:1.15rem">' +
            '<b>Stay safe.</b><span>Meet in a busy campus location and verify ownership before handing anything over.</span>' +
          '</div>' +
        '</aside>' +
      '</article>';

    wire(item);
  }

  /* ------------------------------------------------------------- events */

  function wire(item) {
    var claimFormEl = document.getElementById('claimForm');
    if (claimFormEl) {
      claimFormEl.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('claimMsg').value.trim();
        if (msg.length < 10) {
          UI.toast('Please add a little more detail to your claim.', 'warn');
          return;
        }
        try {
          LF.addClaim(item.id, msg);
          UI.toast('Claim sent to the poster.', 'ok');
          reload();
        } catch (err) {
          UI.toast(err.message, 'err');
        }
      });
    }

    root.querySelectorAll('[data-approve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.respondToClaim(item.id, btn.dataset.approve, 'approve');
        UI.toast('Claim approved — the item is now marked as claimed.', 'ok');
        reload();
      });
    });

    root.querySelectorAll('[data-decline]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LF.respondToClaim(item.id, btn.dataset.decline, 'decline');
        UI.toast('Claim declined.');
        reload();
      });
    });

    var resolve = root.querySelector('[data-resolve]');
    if (resolve) {
      resolve.addEventListener('click', function () {
        LF.updateItem(item.id, { status: 'resolved' });
        UI.toast('Marked as returned.', 'ok');
        reload();
      });
    }

    var reopen = root.querySelector('[data-reopen]');
    if (reopen) {
      reopen.addEventListener('click', function () {
        LF.updateItem(item.id, { status: 'open', claimedBy: '' });
        UI.toast('Listing is open again.');
        reload();
      });
    }

    var del = root.querySelector('[data-delete]');
    if (del) {
      del.addEventListener('click', function () {
        if (!confirm('Delete this listing permanently?')) return;
        LF.deleteItem(item.id);
        UI.toast('Listing deleted.');
        setTimeout(function () { location.href = 'account.html'; }, 400);
      });
    }

    var hide = root.querySelector('[data-hide]');
    if (hide) {
      hide.addEventListener('click', function () {
        LF.updateItem(item.id, { approved: false });
        UI.toast('Listing hidden from the board.');
        reload();
      });
    }

    var approvePost = root.querySelector('[data-approve-post]');
    if (approvePost) {
      approvePost.addEventListener('click', function () {
        LF.updateItem(item.id, { approved: true });
        UI.toast('Listing approved.', 'ok');
        reload();
      });
    }
  }

  /* --------------------------------------------------------------- init */

  UI.renderNav();
  document.getElementById('year').textContent = new Date().getFullYear();
  reload();
})();
