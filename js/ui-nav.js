/* =========================================================================
   ui-nav.js — shared top navigation (depends on ui.js)
   ========================================================================= */
(function () {
  'use strict';

  var UI = window.UI;
  var LF = window.LF;
  var esc = UI.esc;

  function renderNav() {
    var host = document.getElementById('nav');
    if (!host) return;

    var page = document.body.dataset.page || '';
    var user = LF.currentUser();
    var admin = LF.isAdmin();

    function link(href, label, key) {
      var active = page === key ? ' aria-current="page"' : '';
      return '<a class="nav__link" href="' + href + '"' + active + '>' + label + '</a>';
    }

    var authArea;
    if (user) {
      authArea =
        '<div class="nav__user">' +
        '<a class="avatar" href="account.html" title="' +
        esc(user.name) +
        '">' +
        esc(UI.initials(user.name)) +
        '</a>' +
        '<div class="nav__userinfo">' +
        '<a href="account.html">' +
        esc(user.name.split(' ')[0]) +
        '</a>' +
        '<button type="button" class="linkbtn" data-logout>Log out</button>' +
        '</div>' +
        '</div>';
    } else {
      authArea = '<a class="btn btn--ghost btn--sm" href="login.html">Log in</a>';
    }

    host.innerHTML =
      '<div class="nav__inner">' +
      '<a class="brand" href="index.html">' +
      '<span class="brand__mark" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>' +
      '</svg>' +
      '</span>' +
      '<span class="brand__text">Campus <b>Lost&nbsp;&amp;&nbsp;Found</b></span>' +
      '</a>' +
      '<button class="nav__toggle" type="button" aria-expanded="false" aria-controls="navlinks" data-nav-toggle>' +
      '<span></span><span></span><span></span><span class="sr-only">Menu</span>' +
      '</button>' +
      '<nav class="nav__links" id="navlinks">' +
      link('index.html', 'Browse', 'browse') +
      link('report.html?type=lost', 'Report lost', 'lost') +
      link('report.html?type=found', 'Report found', 'found') +
      (user ? link('account.html', 'My posts', 'account') : '') +
      (admin ? link('admin.html', 'Admin', 'admin') : '') +
      '<span class="nav__divider" aria-hidden="true"></span>' +
      authArea +
      '</nav>' +
      '</div>';

    var toggle = host.querySelector('[data-nav-toggle]');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = host.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    var logout = host.querySelector('[data-logout]');
    if (logout) {
      logout.addEventListener('click', async function () {
        logout.disabled = true;
        try {
          await LF.logout();
          UI.toast('You have been logged out.');
          setTimeout(function () {
            location.href = 'index.html';
          }, 400);
        } catch (err) {
          logout.disabled = false;
          UI.toast(err.message, 'err');
        }
      });
    }
  }

  UI.renderNav = renderNav;
})();
