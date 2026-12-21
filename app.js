(() => {
  'use strict';
  const words = Array.isArray(window.DICTIONARY_WORDS) ? window.DICTIONARY_WORDS : [];
  const results = window.SURVEY_RESULTS || {};
  const $ = (selector) => document.querySelector(selector);
  const $all = (selector) => Array.from(document.querySelectorAll(selector));
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const normalize = (value) => String(value ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
  const pct = (count, total=results.total || 31) => Math.round(count / total * 100);
  const n = (group, label) => Number((results[group] || {})[label] || 0);
  const grid = $('#wordGrid');
  const counter = $('#dictionaryCounter');
  const empty = $('#emptyState');
  const search = $('#searchInput');
  const dialog = $('#wordDialog');
  let activeFilter = 'all';

  function renderWords() {
    const query = normalize(search.value).replace(/^это\s+/, '');
    const filtered = words.filter(word => {
      if (activeFilter !== 'all' && word.category !== activeFilter) return false;
      if (!query) return true;
      const haystack = normalize([word.word, word.internet, word.normal, word.simple, word.context, ...word.tags].filter(Boolean).join(' '));
      return haystack.includes(query);
    });
    grid.replaceChildren();
    filtered.forEach((word, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'word-card';
      button.dataset.word = word.word;
      button.setAttribute('aria-label', `Подробнее: ${word.word}`);
      button.innerHTML = `
        <span class="word-top"><span class="word-no">№ ${String(words.indexOf(word)+1).padStart(2,'0')}</span><span class="word-arrow" aria-hidden="true">↗</span></span>
        <span class="word-title">${escapeHtml(word.word)}</span>
        <span class="word-badge">${escapeHtml(word.categoryLabel)}</span>
        <span class="word-definition">${escapeHtml(word.simple)}</span>
        <span class="word-card-bottom"><span>КАРТОЧКА СЛОВА</span><span>ЧИТАТЬ →</span></span>`;
      button.addEventListener('click', () => openWord(word));
      grid.appendChild(button);
    });
    counter.textContent = `${String(filtered.length).padStart(2,'0')} / ${words.length}`;
    empty.hidden = filtered.length !== 0;
  }

  function openWord(word) {
    const classic = word.normal || 'Отдельного привычного значения в русском языке нет: это новое сленговое употребление.';
    const sourceLink = word.source ? `<a class="dialog-source" href="${escapeHtml(word.source)}" target="_blank" rel="noopener noreferrer">Материал для сверки значения ↗</a>` : '';
    $('#dialogContent').innerHTML = `
      <div class="dialog-title-row"><h2 id="dialogTitle">${escapeHtml(word.word)}</h2><span class="dialog-badge">${escapeHtml(word.categoryLabel)}</span></div>
      <div class="dialog-fields"><div class="dialog-field"><span class="mini-label">ПРИВЫЧНОЕ ЗНАЧЕНИЕ</span><p>${escapeHtml(classic)}</p></div><div class="dialog-field digital"><span class="mini-label">В ИНТЕРНЕТЕ</span><p>${escapeHtml(word.internet)}</p></div></div>
      <div class="dialog-extra"><h3>ПРОСТЫМИ СЛОВАМИ</h3><p>${escapeHtml(word.simple)}</p></div>
      <div class="dialog-extra"><h3>ГДЕ ИСПОЛЬЗУЮТ</h3><p>${escapeHtml(word.context)}</p></div>
      <div class="dialog-example"><span class="mini-label">ПРИМЕР УПОТРЕБЛЕНИЯ</span><p>«${escapeHtml(word.example)}»</p><small>Пример составлен специально для объяснения, не является цитатой из соцсетей.</small></div>
      <div class="dialog-extra"><h3>ПРОИСХОЖДЕНИЕ / ОСОБЕННОСТЬ</h3><p>${escapeHtml(word.origin)}</p></div>
      <div class="dialog-tags">${word.tags.map(tag => `<span>#${escapeHtml(tag)}</span>`).join('')}</div>
      <div class="dialog-actions"><button class="copy-button" id="copyExample" type="button">Скопировать пример</button>${sourceLink}</div>`;
    $('#copyExample').addEventListener('click', async (event) => {
      const content = word.example;
      let ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(content); ok = true; } } catch (e) { /* local file may not allow Clipboard API */ }
      if (!ok) {
        const field = document.createElement('textarea');
        field.value = content;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position:fixed;left:-2000px;top:-2000px';
        document.body.appendChild(field);
        field.select();
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        field.remove();
      }
      event.currentTarget.textContent = ok ? 'Скопировано ✓' : 'Выделите текст примера';
    });
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    document.body.classList.add('dialog-open');
  }

  function closeWord() {
    if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
    document.body.classList.remove('dialog-open');
  }

  $('#closeDialog').addEventListener('click', closeWord);
  dialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
  dialog.addEventListener('click', event => { if (event.target === dialog) closeWord(); });
  search.addEventListener('input', renderWords);
  $all('[data-filter]').forEach(chip => chip.addEventListener('click', () => {
    activeFilter = chip.dataset.filter;
    $all('[data-filter]').forEach(button => {
      const selected = button === chip;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    renderWords();
  }));
  $('#resetSearch').addEventListener('click', () => {
    search.value = '';
    $all('[data-filter="all"]')[0].click();
    search.focus();
  });
  document.addEventListener('keydown', event => {
    const target = event.target;
    if ((event.key === '/' || event.code === 'Slash') && !dialog.open && !['INPUT','TEXTAREA'].includes(target.tagName) && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();search.focus();
    }
    if (event.key === 'Escape' && target === search) search.blur();
  });

  const menuToggle = $('#menuToggle');
  const mobileMenu = $('#mobileMenu');
  function hideMenu() { mobileMenu.hidden = true;menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Открыть меню'); }
  menuToggle.addEventListener('click', () => {
    mobileMenu.hidden = !mobileMenu.hidden;
    const expanded = !mobileMenu.hidden;
    menuToggle.setAttribute('aria-expanded',String(expanded));
    menuToggle.setAttribute('aria-label',expanded?'Закрыть меню':'Открыть меню');
  });
  $all('#mobileMenu a').forEach(link => link.addEventListener('click',hideMenu));
  window.addEventListener('resize',()=>{if(window.innerWidth>860)hideMenu();});

  // Charts are generated from aggregated Excel counts, not copied from descriptions or assumptions.
  function renderInsights() {
    const total = results.total || 31;
    $('#respondentsTotal').textContent = String(total);
    const configs = [
      {index:'ПОКАЗАТЕЛЬ 01',count:n('usage','Часто')+n('usage','Иногда'),label:'Используют сленг часто или иногда',detail:`${n('usage','Часто')} часто · ${n('usage','Иногда')} иногда`},
      {index:'ПОКАЗАТЕЛЬ 02',count:n('video','Стало популярным'),label:'Выбрали значение «стало популярным»',detail:'Выражение «видео залетело»'},
      {index:'ПОКАЗАТЕЛЬ 03',count:n('irony','Иронию или насмешку'),label:'Распознали иронию в контексте',detail:'Комментарий «Гениально!»'}
    ];
    $('#insightPanels').innerHTML = configs.map(item => `<div class="insight"><span class="mini-label">${item.index}</span><div class="insight-num">${pct(item.count,total)}%</div><div class="insight-desc">${escapeHtml(item.label)}</div><div class="insight-detail">${item.count} из ${total} · ${escapeHtml(item.detail)}</div></div>`).join('');
  }
  function drawBars(targetId, data) {
    const total = results.total || 31;
    const target = document.getElementById(targetId);
    target.innerHTML = data.map(([label,count]) => `<div class="bar-row"><div class="bar-head"><span class="bar-label">${escapeHtml(label)}</span><span class="bar-value">${count} чел. / ${pct(count,total)}%</span></div><div class="bar-track" role="img" aria-label="${escapeHtml(label)}: ${count} человек из ${total}"><div class="bar-fill" style="--w:${(100*count/total).toFixed(2)}%"></div></div></div>`).join('');
  }
  function renderCharts() {
    const total = results.total || 31;
    drawBars('usageChart', [['Часто',n('usage','Часто')],['Иногда',n('usage','Иногда')],['Редко',n('usage','Редко')],['Никогда',n('usage','Никогда')]]);
    drawBars('ageChart', [['До 18 лет',n('age','До 18 лет')],['18–24 года',n('age','18-24 года')],['25–39 лет',n('age','25-39 лет')],['40 лет и старше',n('age','40 лет и старше')]]);
    const yes=n('useful','Да'), maybe=n('useful','Возможно'), no=n('useful','Нет');
    const donut=$('#usefulDonut');
    donut.style.setProperty('--yes',`${100*yes/total}%`);
    donut.style.setProperty('--maybe',`${100*maybe/total}%`);
    donut.setAttribute('aria-label',`Да: ${yes} из ${total}; возможно: ${maybe} из ${total}; нет: ${no} из ${total}`);
    $('#donutValue').textContent=`${pct(yes,total)}%`;
    $('#usefulLegend').innerHTML=[['Да',yes,'#e7e9ed'],['Возможно',maybe,'#9fa3aa'],['Нет',no,'#41454c']].map(([label,count,color])=>`<div class="legend-line"><i style="background:${color}"></i>${escapeHtml(label)}<span>${count} / ${pct(count,total)}%</span></div>`).join('');
    $('#openResponses').innerHTML=(results.openExamples||[]).map(item=>`<div class="response-quote"><blockquote>${escapeHtml(item.quote)}</blockquote><small>Понимание: ${escapeHtml(item.interpretation)}</small></div>`).join('');
  }
  renderWords();renderInsights();renderCharts();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {entry.target.classList.add('visible');observer.unobserve(entry.target);} 
    }),{threshold:.12});
    $all('.section-heading,.chart-card,.research-conclusion,.word-grid,.about-grid').forEach(el => observer.observe(el));
  }
})();
