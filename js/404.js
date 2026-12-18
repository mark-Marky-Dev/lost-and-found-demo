/* =========================================================================
   404.js — shared nav and footer year for the not-found page
   ========================================================================= */
(function () {
  'use strict';

  window.UI.renderNav();
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
