/* =========================================================================
   404.js — shared nav and footer year for the not-found page
   ========================================================================= */
(async function () {
  'use strict';

  await window.LF.ready;
  window.UI.renderNav();
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
