/* =========================================================================
   item-views.js — HTML fragments for the listing detail page
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var esc = UI.esc;
  var root = document.getElementById('itemRoot');

  function showMissing() {
    root.innerHTML =
      '<div class="empty">' +
      '<div class="empty__icon">&#128533;</div>' +
      '<h3>This listing is not available</h3>' +
      '<p>It may have been removed, or it is still waiting for moderator approval.</p>' +
      '<a class="btn btn--primary" href="index.html">Browse the board</a>' +
      '</div>';
  }

  function contactBox(item) {
    var user = LF.currentUser();

    if (!user) {
      return (
        '<div class="contact-box">' +
        '<h3>Contact details</h3>' +
        '<p class="small muted" style="margin-bottom:.7rem">Log in to see who posted this and to send a claim.</p>' +
        '<a class="btn btn--primary btn--sm" href="login.html?next=' +
        encodeURIComponent('item.html?id=' + item.id) +
        '">Log in to contact</a>' +
        '</div>'
      );
    }

    var lines =
      '<li><strong>Posted by</strong> ' +
      esc(item.contactName || item.ownerName) +
      '</li>' +
      '<li><strong>Email</strong> <a href="mailto:' +
      esc(item.contactEmail) +
      '">' +
      esc(item.contactEmail) +
      '</a></li>';

    if (item.contactPhone) {
      lines +=
        '<li><strong>Phone</strong> <a href="tel:' +
        esc(item.contactPhone.replace(/[^\d+]/g, '')) +
        '">' +
        esc(item.contactPhone) +
        '</a></li>';
    }

    return '<div class="contact-box"><h3>Contact details</h3><ul>' + lines + '</ul></div>';
  }

  function claimList(item, canModerate) {
    if (!item.claims.length) {
      return '<p class="small muted">No claims yet. When someone claims this item, you can approve or decline them here.</p>';
    }

    return (
      '<div>' +
      item.claims
        .map(function (claim) {
          var actions = '';
          if (claim.status === 'pending' && canModerate && item.status !== 'resolved') {
            actions =
              '<div class="claim__actions">' +
              '<button class="btn btn--success btn--sm" data-approve="' +
              esc(claim.id) +
              '">Approve claim</button>' +
              '<button class="btn btn--danger btn--sm" data-decline="' +
              esc(claim.id) +
              '">Decline</button>' +
              '</div>';
          }
          return (
            '<div class="claim">' +
            '<div class="claim__head">' +
            '<span class="avatar">' +
            esc(UI.initials(claim.userName)) +
            '</span>' +
            '<span class="claim__who">' +
            esc(claim.userName) +
            '</span>' +
            '<span class="badge badge--' +
            esc(claim.status) +
            '">' +
            esc(claim.status) +
            '</span>' +
            '<span class="claim__time">' +
            UI.timeAgo(claim.createdAt) +
            '</span>' +
            '</div>' +
            (claim.message ? '<p class="claim__msg">' + esc(claim.message) + '</p>' : '') +
            actions +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function ownerPanel(item) {
    return (
      '<div class="panel" style="margin-top:1.15rem">' +
      '<div class="panel__head"><h2>Claims on your listing</h2></div>' +
      '<div class="panel__body--flush">' +
      claimList(item, true) +
      '</div>' +
      '<div class="panel__body" style="border-top:1px solid var(--line-soft);display:flex;gap:.5rem;flex-wrap:wrap">' +
      (item.status === 'resolved'
        ? '<button class="btn btn--ghost btn--sm" data-reopen>Mark as open again</button>'
        : '<button class="btn btn--success btn--sm" data-resolve>Mark as returned</button>') +
      '<button class="btn btn--danger btn--sm" data-delete>Delete listing</button>' +
      '<span class="spacer"></span>' +
      '<span class="small muted" style="align-self:center">' +
      item.claims.length +
      ' total claim(s)</span>' +
      '</div>' +
      '</div>'
    );
  }

  function claimForm(item) {
    var user = LF.currentUser();
    if (!user) return '';
    if (item.ownerId === user.id) return '';
    if (item.status === 'resolved') {
      return (
        '<div class="notice notice--ok" style="margin-top:1.15rem"><b>This item has been returned.</b> ' +
        '<span>Thanks to everyone who helped track it down.</span></div>'
      );
    }

    var mine = item.claims.find(function (c) {
      return c.userId === user.id;
    });
    if (mine) {
      var label =
        mine.status === 'approved'
          ? 'Your claim was approved — arrange a handover with the poster.'
          : mine.status === 'declined'
            ? 'Your claim was declined.'
            : 'Your claim is awaiting a response from the poster.';
      var kind = mine.status === 'approved' ? 'ok' : mine.status === 'declined' ? 'danger' : 'info';
      return '<div class="notice notice--' + kind + '" style="margin-top:1.15rem"><b>' + label + '</b></div>';
    }

    return (
      '<div class="panel" style="margin-top:1.15rem">' +
      '<div class="panel__head"><h2>' +
      (item.type === 'found' ? 'Is this yours?' : 'Have you seen it?') +
      '</h2></div>' +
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
      '</div>'
    );
  }

  function adminBar(item) {
    if (!LF.isAdmin()) return '';
    return (
      '<div class="notice notice--info" style="margin-bottom:1.15rem">' +
      '<b>Moderator tools</b>' +
      '<span style="margin-left:auto;display:flex;gap:.4rem;flex-wrap:wrap">' +
      (item.approved
        ? '<button class="btn btn--ghost btn--sm" data-hide>Hide from board</button>'
        : '<button class="btn btn--success btn--sm" data-approve-post>Approve listing</button>') +
      '<a class="btn btn--ghost btn--sm" href="admin.html">Open admin panel</a>' +
      '</span>' +
      '</div>'
    );
  }

  window.ItemViews = {
    showMissing: showMissing,
    contactBox: contactBox,
    claimList: claimList,
    ownerPanel: ownerPanel,
    claimForm: claimForm,
    adminBar: adminBar
  };
})();
