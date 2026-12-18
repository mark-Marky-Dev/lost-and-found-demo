/* =========================================================================
   account-views.js ? HTML fragments for the user dashboard
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;
  var esc = UI.esc;

  function header(user) {
    var pending = LF.getItems().filter(function (i) {
      return (
        i.ownerId === user.id &&
        i.claims.some(function (c) {
          return c.status === 'pending';
        })
      );
    }).length;

    return (
      '' +
      '<div class="panel" style="margin-bottom:1.5rem">' +
      '<div class="panel__body" style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap">' +
      '<span class="avatar avatar--lg">' +
      esc(UI.initials(user.name)) +
      '</span>' +
      '<div style="min-width:0">' +
      '<h1 style="font-size:1.35rem">' +
      esc(user.name) +
      '</h1>' +
      '<p class="small muted">' +
      esc(user.email) +
      ' &middot; ' +
      (user.role === 'admin' ? 'Moderator' : 'Student') +
      '</p>' +
      '</div>' +
      '<div style="margin-left:auto;display:flex;gap:.5rem;flex-wrap:wrap">' +
      (user.role === 'admin' ? '<a class="btn btn--ghost btn--sm" href="admin.html">Admin panel</a>' : '') +
      '<a class="btn btn--primary btn--sm" href="report.html?type=lost">+ New listing</a>' +
      '</div>' +
      '</div>' +
      '</div>' +
      (pending
        ? '<div class="notice notice--warn" style="margin-bottom:1.5rem">' +
          '<b>' +
          pending +
          ' listing' +
          (pending === 1 ? '' : 's') +
          ' awaiting your response.</b>' +
          '<span>Someone has claimed your item — review the claim below.</span></div>'
        : '')
    );
  }

  function myClaimsReceived(user) {
    var items = LF.getItems().filter(function (i) {
      return i.ownerId === user.id;
    });
    var withClaims = items.filter(function (i) {
      return i.claims.length > 0;
    });

    if (!withClaims.length) {
      return emptyBox(
        '&#128233;',
        'No claims yet',
        'When someone claims one of your listings it will appear here for you to approve.'
      );
    }

    return withClaims
      .map(function (item) {
        return (
          '<div class="panel" style="margin-bottom:1.15rem">' +
          '<div class="panel__head">' +
          '<h2 style="font-size:1rem"><a href="item.html?id=' +
          esc(item.id) +
          '">' +
          esc(item.title) +
          '</a></h2>' +
          UI.statusBadge(item) +
          '<span class="spacer"></span>' +
          '<span class="small muted">' +
          item.claims.length +
          ' claim(s)</span>' +
          '</div>' +
          '<div class="panel__body--flush">' +
          item.claims
            .map(function (claim) {
              var actions = '';
              if (claim.status === 'pending' && item.status !== 'resolved') {
                actions =
                  '<div class="claim__actions">' +
                  '<button class="btn btn--success btn--sm" data-approve="' +
                  esc(item.id) +
                  '|' +
                  esc(claim.id) +
                  '">Approve</button>' +
                  '<button class="btn btn--danger btn--sm" data-decline="' +
                  esc(item.id) +
                  '|' +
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
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function myPosts(user) {
    var items = LF.getItems().filter(function (i) {
      return i.ownerId === user.id;
    });

    if (!items.length) {
      return emptyBox(
        '&#128230;',
        'You have not posted anything yet',
        'Report a lost item or post something you found to get started.',
        '<a class="btn btn--primary" href="report.html?type=lost">Report a lost item</a>'
      );
    }

    return (
      '<div class="panel"><div class="panel__body--flush"><ul class="rowlist">' +
      items
        .map(function (item) {
          var pending = item.claims.filter(function (c) {
            return c.status === 'pending';
          }).length;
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
            UI.statusBadge(item) +
            (pending
              ? '<span class="badge badge--pending">' + pending + ' new claim' + (pending === 1 ? '' : 's') + '</span>'
              : '') +
            '</div>' +
            '<div class="rowlist__sub">' +
            esc(item.category) +
            ' &middot; ' +
            esc(item.location) +
            ' &middot; posted ' +
            UI.timeAgo(item.createdAt) +
            '</div>' +
            '</div>' +
            '<div class="rowlist__actions">' +
            '<a class="btn btn--ghost btn--sm" href="item.html?id=' +
            esc(item.id) +
            '">Open</a>' +
            (item.status === 'resolved'
              ? '<button class="btn btn--ghost btn--sm" data-reopen="' + esc(item.id) + '">Reopen</button>'
              : '<button class="btn btn--success btn--sm" data-resolve="' + esc(item.id) + '">Mark returned</button>') +
            '<button class="btn btn--danger btn--sm" data-delete="' +
            esc(item.id) +
            '">Delete</button>' +
            '</div>' +
            '</li>'
          );
        })
        .join('') +
      '</ul></div></div>'
    );
  }

  function emptyBox(icon, title, text, action) {
    return (
      '<div class="empty">' +
      '<div class="empty__icon">' +
      icon +
      '</div>' +
      '<h3>' +
      esc(title) +
      '</h3>' +
      '<p>' +
      esc(text) +
      '</p>' +
      (action || '') +
      '</div>'
    );
  }

  function tabsView(user, currentTab) {
    var items = LF.getItems().filter(function (i) {
      return i.ownerId === user.id;
    });
    var pendingTotal = items.reduce(function (n, i) {
      return (
        n +
        i.claims.filter(function (c) {
          return c.status === 'pending';
        }).length
      );
    }, 0);

    var defs = [
      ['posts', 'My listings', items.length],
      ['received', 'Claims received', pendingTotal],
      ['sent', 'My claims', null]
    ];

    return (
      '<div class="filter-chips" role="tablist" aria-label="Dashboard sections">' +
      defs
        .map(function (d) {
          return (
            '<button type="button" class="chip" data-tab="' +
            d[0] +
            '"' +
            ' aria-pressed="' +
            (currentTab === d[0] ? 'true' : 'false') +
            '">' +
            d[1] +
            (d[2] ? '<span class="chip__count">' + d[2] + '</span>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  window.AccountViews = {
    header: header,
    tabsView: tabsView,
    myPosts: myPosts,
    myClaimsReceived: myClaimsReceived,
    emptyBox: emptyBox
  };
})();
