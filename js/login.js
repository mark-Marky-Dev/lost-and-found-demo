/* =========================================================================
   login.js — login and registration in a single panel
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;

  var params = new URLSearchParams(location.search);
  var requestedNext = params.get('next') || 'index.html';
  var nextUrl = /^[a-zA-Z0-9_-]+\.html(\?[^#]*)?$/.test(requestedNext) ? requestedNext : 'index.html';

  var el = {
    title: document.getElementById('authTitle'),
    tabLogin: document.getElementById('tabLogin'),
    tabRegister: document.getElementById('tabRegister'),
    form: document.getElementById('authForm'),
    nameField: document.getElementById('nameField'),
    name: document.getElementById('name'),
    email: document.getElementById('email'),
    password: document.getElementById('password'),
    passwordHint: document.getElementById('passwordHint'),
    error: document.getElementById('authError'),
    submit: document.getElementById('authSubmit'),
    switchLine: document.getElementById('authSwitch'),
    switchLink: document.getElementById('switchLink')
  };

  var mode = params.get('mode') === 'register' ? 'register' : 'login';

  function showError(message) {
    el.error.textContent = message || '';
    el.error.hidden = !message;
  }

  function setMode(next) {
    mode = next;

    var isRegister = mode === 'register';
    el.title.textContent = isRegister ? 'Create your account' : 'Welcome back';
    el.nameField.hidden = !isRegister;
    el.name.required = isRegister;
    el.passwordHint.hidden = !isRegister;
    el.password.autocomplete = isRegister ? 'new-password' : 'current-password';
    el.submit.textContent = isRegister ? 'Create account' : 'Log in';

    el.tabLogin.classList.toggle('is-active', !isRegister);
    el.tabLogin.setAttribute('aria-selected', String(!isRegister));
    el.tabRegister.classList.toggle('is-active', isRegister);
    el.tabRegister.setAttribute('aria-selected', String(isRegister));
    el.tabLogin.style.background = isRegister ? '' : 'var(--blue-600)';
    el.tabLogin.style.color = isRegister ? '' : '#fff';
    el.tabLogin.style.borderColor = isRegister ? '' : 'var(--blue-600)';
    el.tabRegister.style.background = isRegister ? 'var(--blue-600)' : '';
    el.tabRegister.style.color = isRegister ? '#fff' : '';
    el.tabRegister.style.borderColor = isRegister ? 'var(--blue-600)' : '';

    el.switchLine.innerHTML = isRegister
      ? 'Already have an account? <a href="#" id="switchLink">Log in</a>'
      : 'New here? <a href="#" id="switchLink">Create an account</a>';

    document.getElementById('switchLink').addEventListener('click', function (e) {
      e.preventDefault();
      showError('');
      setMode(isRegister ? 'login' : 'register');
    });

    document.title = (isRegister ? 'Create account' : 'Log in') + ' — Campus Lost & Found';
    showError('');

    var url = new URL(location.href);
    if (isRegister) url.searchParams.set('mode', 'register');
    else url.searchParams.delete('mode');
    history.replaceState(null, '', url);
  }

  async function init() {
    await LF.ready;
    UI.renderNav();

    // Already signed in? Offer to continue or switch accounts.
    if (LF.currentUser() && !params.get('stay')) {
      var signedIn = LF.currentUser();
      el.form.innerHTML =
        '<div class="notice notice--ok"><b>You are already logged in</b>' +
        '<span>as ' +
        UI.esc(signedIn.name) +
        ' (' +
        UI.esc(signedIn.email) +
        ').</span></div>' +
        '<div class="form-actions" style="flex-direction:column">' +
        '<a class="btn btn--primary btn--block" href="' +
        UI.esc(nextUrl) +
        '">Continue</a>' +
        '<button class="btn btn--ghost btn--block" type="button" id="switchAccount">Log out and switch account</button>' +
        '</div>';
      el.tabLogin.parentElement.hidden = true;
      el.switchLine.hidden = true;
      el.title.textContent = 'Already signed in';
      document.getElementById('switchAccount').addEventListener('click', async function () {
        try {
          await LF.logout();
        } catch (err) {
          UI.toast(err.message, 'err');
          return;
        }
        location.href = 'login.html?stay=1' + (nextUrl !== 'index.html' ? '&next=' + encodeURIComponent(nextUrl) : '');
      });
      return;
    }

    el.tabLogin.addEventListener('click', function () {
      setMode('login');
    });
    el.tabRegister.addEventListener('click', function () {
      setMode('register');
    });

    el.form.addEventListener('submit', async function (e) {
      e.preventDefault();
      showError('');

      var email = el.email.value.trim();
      var password = el.password.value;

      if (!email) {
        showError('Please enter your email.');
        el.email.focus();
        return;
      }
      if (!password) {
        showError('Please enter your password.');
        el.password.focus();
        return;
      }

      el.submit.disabled = true;
      var original = el.submit.textContent;
      el.submit.textContent = 'Please wait…';

      try {
        if (mode === 'register') {
          await LF.register(el.name.value, email, password);
          UI.toast('Account created — welcome!', 'ok');
        } else {
          await LF.login(email, password);
          UI.toast('Logged in. Welcome back!', 'ok');
        }
        setTimeout(function () {
          location.href = nextUrl;
        }, 400);
      } catch (err) {
        el.submit.disabled = false;
        el.submit.textContent = original;
        showError(err.message || 'Something went wrong.');
      }
    });

    setMode(mode);
    if (mode === 'register') el.name.focus();
    else el.email.focus();
  }

  init();
})();
