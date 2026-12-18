/* =========================================================================
   report.js — create a lost or found listing
   ========================================================================= */
(function () {
  'use strict';

  var LF = window.LF;
  var UI = window.UI;

  var MAX_EDGE = 900;
  var QUALITY = 0.72;

  var el = {
    gate: document.getElementById('loginGate'),
    form: document.getElementById('reportForm'),
    postingAs: document.getElementById('postingAs'),
    typeLost: document.getElementById('typeLost'),
    typeFound: document.getElementById('typeFound'),
    title: document.getElementById('title'),
    category: document.getElementById('category'),
    location: document.getElementById('location'),
    date: document.getElementById('date'),
    dateLabel: document.getElementById('dateLabel'),
    description: document.getElementById('description'),
    descCount: document.getElementById('descCount'),
    contactEmail: document.getElementById('contactEmail'),
    contactPhone: document.getElementById('contactPhone'),
    uploader: document.getElementById('uploader'),
    photoInput: document.getElementById('photoInput'),
    uploaderIdle: document.getElementById('uploaderIdle'),
    uploaderPreview: document.getElementById('uploaderPreview'),
    previewImg: document.getElementById('previewImg'),
    removePhoto: document.getElementById('removePhoto'),
    formError: document.getElementById('formError'),
    submitBtn: document.getElementById('submitBtn')
  };

  var photoData = '';

  function todayISO() {
    var d = new Date();
    var off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }

  function setType(type) {
    var isLost = type !== 'found';
    el.typeLost.checked = isLost;
    el.typeFound.checked = !isLost;
    el.dateLabel.innerHTML = (isLost ? 'Date lost' : 'Date found') + ' <span class="req">*</span>';
    document.title = (isLost ? 'Report a lost item' : 'Report a found item') + ' — Campus Lost & Found';
  }

  function currentType() {
    return el.typeFound.checked ? 'found' : 'lost';
  }

  function showError(message) {
    el.formError.textContent = message;
    el.formError.hidden = !message;
  }

  /* ------------------------------------------------------ photo handling */

  /* Downscale + re-encode so localStorage does not fill up with 4MB photos. */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) {
        reject(new Error('That file does not look like an image.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('Could not read that file.'));
      };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () {
          reject(new Error('Could not open that image.'));
        };
        img.onload = function () {
          var scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
          var w = Math.round(img.width * scale);
          var h = Math.round(img.height * scale);
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            resolve(canvas.toDataURL('image/jpeg', QUALITY));
          } catch {
            reject(new Error('Could not process that image.'));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function clearPhoto() {
    photoData = '';
    el.photoInput.value = '';
    el.previewImg.removeAttribute('src');
    el.uploaderPreview.hidden = true;
    el.uploaderIdle.hidden = false;
  }

  function handleFile(file) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      UI.toast('That image is too large — please pick one under 12 MB.', 'err');
      return;
    }
    compressImage(file)
      .then(function (dataUrl) {
        photoData = dataUrl;
        el.previewImg.src = dataUrl;
        el.uploaderPreview.hidden = false;
        el.uploaderIdle.hidden = true;
        UI.toast('Photo attached.', 'ok');
      })
      .catch(function (err) {
        UI.toast(err.message, 'err');
      });
  }

  /* ----------------------------------------------------------- validation */

  function validate() {
    if (!el.title.value.trim() || el.title.value.trim().length < 4) {
      return { field: el.title, message: 'Please give the item a clear title (at least 4 characters).' };
    }
    if (!el.category.value) {
      return { field: el.category, message: 'Please choose a category.' };
    }
    if (!el.location.value) {
      return { field: el.location, message: 'Please choose where it was lost or found.' };
    }
    if (!el.date.value) {
      return { field: el.date, message: 'Please choose a date.' };
    }
    if (el.date.value > todayISO()) {
      return { field: el.date, message: 'The date cannot be in the future.' };
    }
    if (el.description.value.trim().length < 15) {
      return {
        field: el.description,
        message: 'Please describe the item in a little more detail (at least 15 characters).'
      };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.contactEmail.value.trim())) {
      return { field: el.contactEmail, message: 'Please enter a valid contact email.' };
    }
    return null;
  }

  /* ---------------------------------------------------------------- init */

  function init() {
    UI.renderNav();
    document.getElementById('year').textContent = new Date().getFullYear();

    var user = LF.currentUser();
    if (!user) {
      el.gate.hidden = false;
      var next = 'report.html' + location.search;
      document.getElementById('gateLogin').href = 'login.html?next=' + encodeURIComponent(next);
      document.getElementById('gateRegister').href = 'login.html?mode=register&next=' + encodeURIComponent(next);
      return;
    }

    el.form.hidden = false;
    el.postingAs.textContent = 'Posting as ' + user.name;

    el.category.innerHTML =
      '<option value="">Choose a category…</option>' +
      LF.CATEGORIES.map(function (c) {
        return '<option value="' + UI.esc(c) + '">' + UI.esc(c) + '</option>';
      }).join('');

    el.location.innerHTML =
      '<option value="">Choose a location…</option>' +
      LF.LOCATIONS.map(function (l) {
        return '<option value="' + UI.esc(l) + '">' + UI.esc(l) + '</option>';
      }).join('');

    el.date.max = todayISO();
    el.date.value = todayISO();
    el.contactEmail.value = user.email;

    var params = new URLSearchParams(location.search);
    setType(params.get('type') === 'found' ? 'found' : 'lost');
    if (params.get('category') && LF.CATEGORIES.indexOf(params.get('category')) >= 0) {
      el.category.value = params.get('category');
    }

    el.typeLost.addEventListener('change', function () {
      setType('lost');
    });
    el.typeFound.addEventListener('change', function () {
      setType('found');
    });

    el.description.addEventListener('input', function () {
      el.descCount.textContent = el.description.value.length;
    });

    el.photoInput.addEventListener('change', function (e) {
      handleFile(e.target.files && e.target.files[0]);
    });

    el.removePhoto.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      clearPhoto();
    });

    // Drag and drop support on the upload box.
    ['dragenter', 'dragover'].forEach(function (type) {
      el.uploader.addEventListener(type, function (e) {
        e.preventDefault();
        el.uploader.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach(function (type) {
      el.uploader.addEventListener(type, function (e) {
        e.preventDefault();
        el.uploader.classList.remove('is-drag');
      });
    });
    el.uploader.addEventListener('drop', function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      showError('');

      if (!LF.currentUser()) {
        showError('Your session expired. Please log in again.');
        return;
      }

      var problem = validate();
      if (problem) {
        showError(problem.message);
        problem.field.focus();
        problem.field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      el.submitBtn.disabled = true;
      el.submitBtn.textContent = 'Publishing…';

      try {
        var item = LF.createItem({
          type: currentType(),
          title: el.title.value,
          category: el.category.value,
          location: el.location.value,
          date: el.date.value,
          description: el.description.value,
          photo: photoData,
          contactEmail: el.contactEmail.value,
          contactPhone: el.contactPhone.value
        });

        UI.toast(item.approved ? 'Listing published.' : 'Listing sent for review.', 'ok');
        setTimeout(function () {
          location.href = 'item.html?id=' + encodeURIComponent(item.id) + '&posted=1';
        }, 500);
      } catch (err) {
        el.submitBtn.disabled = false;
        el.submitBtn.textContent = 'Publish listing';
        if (err.code === 'storage-full') {
          showError('Browser storage is full. Try a smaller photo or delete some older listings.');
        } else {
          showError(err.message || 'Something went wrong. Please try again.');
        }
      }
    });
  }

  init();
})();
