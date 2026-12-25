/*
 * Блок «Прикрепить фото решения» для письменных задач.
 * Фото не загружается на сайт: его можно посмотреть, скачать
 * или отправить через системное меню «Поделиться» / контакты учителя.
 */
(function (root) {
  'use strict';

  function esc(raw) {
    return String(raw == null ? '' : raw).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' Б';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' КБ';
    return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' МБ';
  }

  function buildPhotoBox(task, opts) {
    opts = opts || {};
    const contacts = Object.assign({
      whatsapp: 'https://wa.me/79168536944',
      telegram: 'https://t.me/+79168536944',
      email: 'gingeralex@mail.ru'
    }, opts.contacts || {});
    const track = typeof opts.trackGoal === 'function' ? opts.trackGoal : function () {};
    const toast = typeof opts.toast === 'function' ? opts.toast : function () {};
    const mode = opts.mode || '';
    const gameTitle = opts.gameTitle || 'Наряди ёлку';
    const MAX_SIZE = 20 * 1024 * 1024;

    let file = null;
    let objectUrl = null;

    const waBase = contacts.whatsapp;
    const waText = 'Здравствуйте! Отправляю фото решения задачи «' + (task.title || '') + '» из игры «' + gameTitle + '».';
    const waHref = waBase + (waBase.indexOf('?') >= 0 ? '&' : '?') + 'text=' + encodeURIComponent(waText);
    const mailHref = 'mailto:' + contacts.email +
      '?subject=' + encodeURIComponent('Фото решения — ' + (task.title || '')) +
      '&body=' + encodeURIComponent(waText + ' Фото прикреплю к письму.');

    const box = document.createElement('details');
    box.className = 'photo-box';
    box.innerHTML =
      '<summary><span aria-hidden="true">📷</span> Прикрепить фото решения <small>по желанию</small></summary>' +
      '<div class="photo-inner">' +
        '<p class="photo-lead">Сфотографируй решение в тетради — фото останется на твоём устройстве. Ответы в полях проверяются автоматически, а фото можно отправить учителю или сохранить.</p>' +
        '<div class="photo-controls">' +
          '<button type="button" class="photo-btn photo-btn--pick">📎 Выбрать фото</button>' +
          '<button type="button" class="photo-btn photo-btn--save" disabled>⬇️ Скачать фото</button>' +
          '<button type="button" class="photo-btn photo-btn--share" disabled>📤 Поделиться</button>' +
          '<input type="file" class="sr-only" accept="image/*" tabindex="-1" aria-hidden="true">' +
        '</div>' +
        '<div class="photo-preview" hidden><img alt="Фото решения" decoding="async"></div>' +
        '<p class="photo-hint" aria-live="polite">Фото хранится только на твоём устройстве и никуда не загружается само. Ответы в полях проверяются автоматически.</p>' +
        '<div class="photo-fallback" hidden>' +
          '<p>Меню «Поделиться» не сработало. Скачай фото (кнопка выше) и прикрепи его в WhatsApp, Telegram или письме — или покажи учителю на уроке.</p>' +
          '<div class="photo-fallback-links">' +
            '<a data-channel="whatsapp" target="_blank" rel="noopener" href="' + esc(waHref) + '">WhatsApp</a>' +
            '<a data-channel="telegram" target="_blank" rel="noopener" href="' + esc(contacts.telegram) + '">Telegram</a>' +
            '<a data-channel="email" href="' + esc(mailHref) + '">Письмо</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    const input = box.querySelector('input[type="file"]');
    const pickBtn = box.querySelector('.photo-btn--pick');
    const saveBtn = box.querySelector('.photo-btn--save');
    const shareBtn = box.querySelector('.photo-btn--share');
    const preview = box.querySelector('.photo-preview');
    const img = box.querySelector('.photo-preview img');
    const hint = box.querySelector('.photo-hint');
    const fallback = box.querySelector('.photo-fallback');

    function setHint(text, cls) {
      hint.textContent = text;
      hint.className = 'photo-hint' + (cls ? ' ' + cls : '');
    }
    function updateButtons() {
      saveBtn.disabled = !file;
      shareBtn.disabled = !file;
    }
    function revoke() {
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch (e) { /* не критично */ }
        objectUrl = null;
      }
    }

    pickBtn.addEventListener('click', function () { input.click(); });

    input.addEventListener('change', function () {
      const picked = input.files && input.files[0];
      if (!picked) return;
      if (!/^image\//.test(picked.type || '')) {
        input.value = '';
        setHint('Это не похоже на изображение. Выбери фото в формате JPG, PNG или HEIC.', 'is-warn');
        return;
      }
      if (picked.size > MAX_SIZE) {
        input.value = '';
        setHint('Фото слишком большое (больше 20 МБ). Попробуй выбрать файл поменьше.', 'is-warn');
        return;
      }
      revoke();
      file = picked;
      objectUrl = URL.createObjectURL(picked);
      img.src = objectUrl;
      preview.hidden = false;
      fallback.hidden = true;
      updateButtons();
      setHint('Фото прикреплено: ' + (picked.name || 'снимок') + ' (' + formatSize(picked.size) + '). Его можно скачать или отправить через «Поделиться».', 'is-ok');
      track('photo_attached', { mode: mode, task: task.id, size: picked.size });
      input.value = '';
    });

    saveBtn.addEventListener('click', function () {
      if (!file || !objectUrl) return;
      const m = /\.([a-z0-9]+)$/i.exec(file.name || '');
      const ext = m ? '.' + m[1].toLowerCase() : '.jpg';
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = 'reshenie-zadachi-' + (task.n != null ? task.n : task.id) + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setHint('Фото сохранено в загрузки. Его можно прикрепить в чат или письмо.', 'is-ok');
      track('photo_saved', { mode: mode, task: task.id });
    });

    shareBtn.addEventListener('click', async function () {
      if (!file) return;
      const shareData = {
        files: [file],
        title: 'Фото решения — ' + (task.title || ''),
        text: 'Фото решения задачи «' + (task.title || '') + '» из игры «' + gameTitle + '».'
      };
      try {
        if (navigator.share) {
          let can = true;
          if (typeof navigator.canShare === 'function') {
            try { can = navigator.canShare(shareData); } catch (e) { can = false; }
          }
          if (can) {
            await navigator.share(shareData);
            fallback.hidden = true;
            setHint('Фото отправлено через меню «Поделиться».', 'is-ok');
            track('photo_shared', { mode: mode, task: task.id });
            return;
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') {
          setHint('Отправка отменена — фото осталось на устройстве.', '');
          return;
        }
      }
      fallback.hidden = false;
      setHint('На этом устройстве не получилось открыть меню «Поделиться» с фото. Скачай фото или отправь его по ссылкам ниже.', 'is-warn');
      toast('Фото можно скачать или отправить по ссылкам ниже.');
    });

    return { element: box, revoke: revoke };
  }

  root.NYPhotoBlock = { build: buildPhotoBox };
})(window);
