/* =========================================================================
   browse.js — search, filter and render the listings board
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;

  var state = {
    q: '',
    type: '', // '' | 'lost' | 'found'
    category: '',
    status: '',
    sort: 'newest'
  };

  var el = {
    cards: document.getElementById('cards'),
    empty: document.getElementById('emptyState'),
    summary: document.getElementById('resultSummary'),
    chips: document.getElementById('typeChips'),
    stats: document.getElementById('heroStats'),
    filters: document.getElementById('filters'),
    q: document.getElementById('q'),
    category: document.getElementById('category'),
    status: document.getElementById('status'),
    sort: document.getElementById('sort'),
    heroSearch: document.getElementById('heroSearch'),
    heroQuery: document.getElementById('heroQuery')
  };

  /* ------------------------------------------------------------- helpers */

  function readUrl() {
    var p = new URLSearchParams(location.search);
    state.q = p.get('q') || '';
    state.type = p.get('type') === 'lost' || p.get('type') === 'found' ? p.get('type') : '';
    state.category = p.get('category') || '';
    state.status = p.get('status') || '';
    state.sort = p.get('sort') || 'newest';
  }

  function writeUrl() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.type) p.set('type', state.type);
    if (state.category) p.set('category', state.category);
    if (state.status) p.set('status', state.status);
    if (state.sort && state.sort !== 'newest') p.set('sort', state.sort);
    var qs = p.toString();
    history.replaceState(null, '', qs ? '?' + qs : location.pathname);
  }

  function matches(item, query) {
    if (!query) return true;
    var hay = [item.title, item.description, item.location, item.category, item.ownerName].join(' ').toLowerCase();
    return query
      .toLowerCase()
      .split(/\s+/)
      .every(function (word) {
        return hay.indexOf(word) >= 0;
      });
  }

  function applyFilters() {
    var list = LF.visibleItems().filter(function (item) {
      if (state.type && item.type !== state.type) return false;
      if (state.category && item.category !== state.category) return false;
      if (state.status && item.status !== state.status) return false;
      return matches(item, state.q);
    });

    list.sort(function (a, b) {
      switch (state.sort) {
        case 'oldest':
          return new Date(a.createdAt) - new Date(b.createdAt);
        case 'date-desc':
          return String(b.date).localeCompare(String(a.date));
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

    return list;
  }

  /* --------------------------------------------------------------- render */

  function renderStats() {
    var all = LF.visibleItems();
    var lost = all.filter(function (i) {
      return i.type === 'lost';
    }).length;
    var found = all.filter(function (i) {
      return i.type === 'found';
    }).length;
    var returned = all.filter(function (i) {
      return i.status === 'resolved';
    }).length;

    el.stats.innerHTML = stat(returned, 'items returned') + stat(lost, 'lost reports') + stat(found, 'found reports');

    function stat(value, label) {
      return '<div class="hero__stat"><b>' + value + '</b>' + label + '</div>';
    }
  }

  function renderChips() {
    var all = LF.visibleItems();
    var counts = {
      '': all.length,
      lost: all.filter(function (i) {
        return i.type === 'lost';
      }).length,
      found: all.filter(function (i) {
        return i.type === 'found';
      }).length
    };
    var options = [
      ['', 'All items'],
      ['lost', 'Lost'],
      ['found', 'Found']
    ];

    el.chips.innerHTML = options
      .map(function (opt) {
        return (
          '<button type="button" class="chip" data-type="' +
          opt[0] +
          '"' +
          ' aria-pressed="' +
          (state.type === opt[0] ? 'true' : 'false') +
          '">' +
          opt[1] +
          '<span class="chip__count">' +
          counts[opt[0]] +
          '</span></button>'
        );
      })
      .join('');

    el.chips.querySelectorAll('[data-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.type = btn.dataset.type;
        render();
      });
    });
  }

  function renderSummary(list) {
    var total = LF.visibleItems().length;
    var bits = [];
    if (state.q) bits.push('matching “' + state.q + '”');
    if (state.type) bits.push(state.type);
    if (state.category) bits.push(state.category.toLowerCase());
    if (state.status) bits.push(state.status === 'resolved' ? 'returned' : state.status);

    if (bits.length) {
      el.summary.textContent =
        list.length + ' of ' + total + ' listing' + (total === 1 ? '' : 's') + ' — ' + bits.join(', ');
    } else {
      el.summary.textContent = total + ' listing' + (total === 1 ? '' : 's') + ' on the board';
    }
  }

  function renderEmpty() {
    var hasFilters = state.q || state.type || state.category || state.status;
    el.empty.innerHTML =
      '<div class="empty">' +
      '<div class="empty__icon">' +
      (hasFilters ? '&#128269;' : '&#128230;') +
      '</div>' +
      '<h3>' +
      (hasFilters ? 'No listings match those filters' : 'The board is empty') +
      '</h3>' +
      '<p>' +
      (hasFilters
        ? 'Try a different keyword, or clear the filters to see everything.'
        : 'Be the first to post a lost or found item.') +
      '</p>' +
      (hasFilters
        ? '<button type="button" class="btn btn--ghost" id="clearFilters">Clear filters</button>'
        : '<a class="btn btn--primary" href="report.html?type=lost">Report an item</a>') +
      '</div>';

    var clear = document.getElementById('clearFilters');
    if (clear) {
      clear.addEventListener('click', function () {
        state.q = '';
        state.type = '';
        state.category = '';
        state.status = '';
        el.q.value = '';
        el.category.value = '';
        el.status.value = '';
        el.heroQuery.value = '';
        render();
      });
    }
  }

  function render() {
    var list = applyFilters();
    renderChips();
    renderSummary(list);
    renderStats();

    if (!list.length) {
      el.cards.innerHTML = '';
      renderEmpty();
    } else {
      el.empty.innerHTML = '';
      el.cards.innerHTML = list.map(UI.itemCard).join('');
    }

    el.q.value = state.q;
    el.heroQuery.value = state.q;
    el.category.value = state.category;
    el.status.value = state.status;
    el.sort.value = state.sort;

    writeUrl();
  }

  /* ---------------------------------------------------------------- init */

  function init() {
    UI.renderNav();
    document.getElementById('year').textContent = new Date().getFullYear();

    el.category.innerHTML =
      '<option value="">All categories</option>' +
      LF.CATEGORIES.map(function (c) {
        return '<option value="' + UI.esc(c) + '">' + UI.esc(c) + '</option>';
      }).join('');

    readUrl();

    // Filter form changes are live; submit is just a no-op navigation guard.
    el.filters.addEventListener('input', function (e) {
      if (e.target === el.q) state.q = e.target.value.trim();
      if (e.target === el.category) state.category = e.target.value;
      if (e.target === el.status) state.status = e.target.value;
      if (e.target === el.sort) state.sort = e.target.value;
      render();
    });
    el.filters.addEventListener('submit', function (e) {
      e.preventDefault();
    });

    el.heroSearch.addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = el.heroQuery.value.trim();
      render();
      document.querySelector('.section-head').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    render();
  }

  init();
})();
