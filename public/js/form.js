'use strict';

// ─────────────────────────────────────────
// 製品マスタ
// ─────────────────────────────────────────
let productGroups = [];

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    const json = await res.json();
    productGroups = json.groups || [];
  } catch {
    productGroups = [];
  }
}

// ─────────────────────────────────────────
// 製品ピッカー（グループタブ + 検索バー）
// ─────────────────────────────────────────

/**
 * 製品ピッカーをコンテナに初期化する
 * @param {HTMLElement} container  - .product-select-wrap
 * @param {string}      inputName  - hidden input の name 属性
 */
function initProductSelect(container, inputName) {
  // hidden（実際の値を保持）
  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  hidden.name = inputName;
  container.appendChild(hidden);

  // トリガーボタン（製品名表示）
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'product-trigger placeholder';
  trigger.textContent = '製品を選択...';
  container.appendChild(trigger);

  // ピッカーを開く
  trigger.addEventListener('click', () => openPicker(hidden, trigger));
}

// 現在開いているピッカーの状態
let pickerOverlay = null;

function openPicker(hiddenInput, trigger) {
  // 既存のピッカーを閉じる
  closePicker();

  let activeGroup = 'all'; // 'all' または グループ label
  let searchQuery = '';

  // ─── オーバーレイ ───────────────────────
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closePicker(); });

  // ─── モーダル ───────────────────────────
  const modal = document.createElement('div');
  modal.className = 'picker-modal';
  overlay.appendChild(modal);

  // ─── ヘッダー ────────────────────────────
  const header = document.createElement('div');
  header.className = 'picker-header';

  const headerTop = document.createElement('div');
  headerTop.className = 'picker-header-top';

  const title = document.createElement('div');
  title.className = 'picker-title';
  title.textContent = '製品を選択';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'picker-close';
  closeBtn.innerHTML = '&times;';
  closeBtn.addEventListener('click', closePicker);

  headerTop.appendChild(title);
  headerTop.appendChild(closeBtn);

  // 検索バー
  const searchWrap = document.createElement('div');
  searchWrap.className = 'picker-search-wrap';

  const searchIcon = document.createElement('span');
  searchIcon.className = 'picker-search-icon';
  searchIcon.textContent = '🔍';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'picker-search';
  searchInput.placeholder = '製品名を検索...';
  searchInput.autocomplete = 'off';
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    if (searchQuery.trim()) activeGroup = 'all'; // 検索中は全グループ表示
    renderTabs();
    renderList();
  });

  searchWrap.appendChild(searchIcon);
  searchWrap.appendChild(searchInput);
  header.appendChild(headerTop);
  header.appendChild(searchWrap);
  modal.appendChild(header);

  // ─── グループタブ ────────────────────────
  const tabs = document.createElement('div');
  tabs.className = 'picker-tabs';
  modal.appendChild(tabs);

  // ─── 新規登録フォーム ────────────────────
  const registerArea = document.createElement('div');
  registerArea.className = 'picker-register-area';
  registerArea.style.display = 'none';
  modal.appendChild(registerArea);

  // ─── 製品リスト ─────────────────────────
  const list = document.createElement('div');
  list.className = 'picker-list';
  modal.appendChild(list);

  // タブ描画
  function renderTabs() {
    tabs.innerHTML = '';
    const allGroups = [{ label: 'すべて', key: 'all' },
      ...productGroups.map(g => ({ label: g.label, key: g.label }))];

    for (const { label, key } of allGroups) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'picker-tab' + (activeGroup === key ? ' active' : '');
      tab.textContent = label;
      tab.addEventListener('click', () => {
        activeGroup = key;
        searchInput.value = '';
        searchQuery = '';
        renderTabs();
        renderList();
      });
      tabs.appendChild(tab);
    }
  }

  // リスト描画
  function renderList() {
    list.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();
    let totalCount = 0;

    const groupsToShow = activeGroup === 'all'
      ? productGroups
      : productGroups.filter(g => g.label === activeGroup);

    for (const group of groupsToShow) {
      const matched = q
        ? group.products.filter(p => p.toLowerCase().includes(q))
        : group.products;
      if (!matched.length) continue;
      totalCount += matched.length;

      // グループラベル（「すべて」表示時のみ）
      if (activeGroup === 'all') {
        const gl = document.createElement('div');
        gl.className = 'picker-group-label';
        gl.textContent = group.label;
        list.appendChild(gl);
      }

      for (const name of matched) {
        const item = document.createElement('div');
        item.className = 'picker-item' + (hiddenInput.value === name ? ' selected' : '');

        if (q) {
          const idx = name.toLowerCase().indexOf(q);
          item.innerHTML =
            esc(name.slice(0, idx)) +
            '<mark>' + esc(name.slice(idx, idx + q.length)) + '</mark>' +
            esc(name.slice(idx + q.length));
        } else {
          item.textContent = name;
        }

        item.addEventListener('click', () => {
          hiddenInput.value = name;
          trigger.textContent = name;
          trigger.classList.remove('placeholder');
          closePicker();
          updateTotals();
        });
        list.appendChild(item);
      }
    }

    // 新規登録ボタン（常に最下部 or 検索ゼロ件時に強調）
    const addBtn = document.createElement('div');
    addBtn.className = 'picker-item picker-add-btn';
    if (totalCount === 0 && q) {
      addBtn.innerHTML = `＋ 「<strong>${esc(q)}</strong>」を新規登録する`;
      addBtn.dataset.prefill = q;
    } else {
      addBtn.textContent = '＋ 新しい製品を登録する';
      addBtn.dataset.prefill = '';
    }
    addBtn.addEventListener('click', () => showRegisterForm(addBtn.dataset.prefill));
    list.appendChild(addBtn);

    if (totalCount === 0 && !q) {
      const empty = document.createElement('div');
      empty.className = 'picker-empty';
      empty.textContent = '製品が登録されていません';
      list.insertBefore(empty, addBtn);
    }
  }

  // 新規登録フォームを表示
  function showRegisterForm(prefill = '') {
    list.style.display = 'none';
    tabs.style.display = 'none';
    registerArea.style.display = 'block';
    registerArea.innerHTML = '';

    const title2 = document.createElement('div');
    title2.style.cssText = 'font-weight:700; font-size:0.95rem; padding:14px 16px 8px; border-bottom:1px solid #e5e7eb;';
    title2.textContent = '新しい製品を登録';
    registerArea.appendChild(title2);

    const form = document.createElement('div');
    form.style.cssText = 'padding:16px; display:flex; flex-direction:column; gap:14px;';

    // 製品名入力
    const nameGroup = document.createElement('div');
    nameGroup.className = 'form-group';
    const nameLabel = document.createElement('label');
    nameLabel.textContent = '製品名 *';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'picker-search';
    nameInput.style.padding = '10px 12px';
    nameInput.placeholder = '製品名を入力...';
    nameInput.value = prefill;
    nameGroup.appendChild(nameLabel);
    nameGroup.appendChild(nameInput);
    form.appendChild(nameGroup);

    // グループ選択
    const groupGroup = document.createElement('div');
    groupGroup.className = 'form-group';
    const groupLabel = document.createElement('label');
    groupLabel.textContent = 'グループ *';
    const groupSel = document.createElement('select');
    groupSel.style.cssText = 'border:1px solid #e5e7eb; border-radius:6px; padding:10px 12px; font-size:1rem; font-family:inherit;';
    groupSel.innerHTML = '<option value="">選択してください</option>' +
      productGroups.map(g => `<option value="${esc(g.label)}">${esc(g.label)}</option>`).join('');
    // 自動推測: 検索クエリから
    if (prefill) {
      const guessed = guessGroup(prefill);
      if (guessed) groupSel.value = guessed;
    }
    groupGroup.appendChild(groupLabel);
    groupGroup.appendChild(groupSel);
    form.appendChild(groupGroup);

    const errMsg = document.createElement('div');
    errMsg.style.cssText = 'color:#dc2626; font-size:0.88rem; display:none;';
    form.appendChild(errMsg);

    // ボタン
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex; gap:10px;';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-primary';
    saveBtn.style.flex = '1';
    saveBtn.textContent = '登録する';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'btn';
    backBtn.style.cssText = 'background:#f3f4f6; color:#374151;';
    backBtn.textContent = '戻る';
    backBtn.addEventListener('click', () => {
      registerArea.style.display = 'none';
      list.style.display = '';
      tabs.style.display = '';
    });

    saveBtn.addEventListener('click', async () => {
      const newName = nameInput.value.trim();
      const newGroup = groupSel.value;
      if (!newName) { errMsg.textContent = '製品名を入力してください。'; errMsg.style.display = ''; return; }
      if (!newGroup) { errMsg.textContent = 'グループを選択してください。'; errMsg.style.display = ''; return; }

      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="spinner"></span>';

      try {
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newName, group: newGroup }),
        });
        const json = await res.json();
        if (!res.ok) {
          errMsg.textContent = json.message;
          errMsg.style.display = '';
          saveBtn.disabled = false;
          saveBtn.textContent = '登録する';
          return;
        }

        // マスタ更新して選択
        productGroups = json.data.groups;
        hiddenInput.value = newName;
        trigger.textContent = newName;
        trigger.classList.remove('placeholder');
        updateTotals();
        closePicker();
      } catch {
        errMsg.textContent = 'インターネット接続を確認し、もう一度お試しください。';
        errMsg.style.display = '';
        saveBtn.disabled = false;
        saveBtn.textContent = '登録する';
      }
    });

    btnRow.appendChild(saveBtn);
    btnRow.appendChild(backBtn);
    form.appendChild(btnRow);
    registerArea.appendChild(form);

    setTimeout(() => nameInput.focus(), 50);
  }

  // グループ自動推測（文字種から）
  function guessGroup(name) {
    if (!name) return '';
    const c = name[0];
    if (/[\u4E00-\u9FFF]/.test(c)) return '漢字';
    if (/[\u3040-\u309F]/.test(c)) return 'ひらがな';
    if (/[\u30A0-\u30FF]/.test(c)) return 'カタカナ';
    if (/[A-Za-z]/.test(c)) return 'アルファベット';
    if (/[0-9]/.test(c)) return '数字・型番';
    return '';
  }

  renderTabs();
  renderList();

  document.body.appendChild(overlay);
  pickerOverlay = overlay;

  // 開いたらすぐ検索バーにフォーカス
  requestAnimationFrame(() => searchInput.focus());
}

function closePicker() {
  if (pickerOverlay) {
    pickerOverlay.remove();
    pickerOverlay = null;
  }
}

// ─────────────────────────────────────────
// 目視破棄 自動合計ウィジェット
// ─────────────────────────────────────────

/**
 * 目視破棄の「項目追加型 + 自動合計」ウィジェットを構築する。
 * @param {number}      benNum      - 便番号
 * @param {HTMLElement} group       - .form-group 要素（ここに子要素を追加）
 * @returns {HTMLInputElement}      - 合計値を保持する hidden input（OCR連携用）
 */
function buildMokushiWidget(benNum, group) {
  // 合計値を保持する hidden input（このまま送信される）
  const hiddenInput = document.createElement('input');
  hiddenInput.type = 'hidden';
  hiddenInput.name = `ben${benNum}_mokushi_haki`;
  hiddenInput.value = '0';
  group.appendChild(hiddenInput);

  // 各行を並べるコンテナ
  const rowsContainer = document.createElement('div');
  rowsContainer.className = 'mokushi-rows';
  group.appendChild(rowsContainer);

  // 合計表示
  const sumDisplay = document.createElement('div');
  sumDisplay.className = 'mokushi-sum';
  sumDisplay.textContent = '合計：0 本';
  group.appendChild(sumDisplay);

  // ＋追加ボタン
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn-mokushi-add';
  addBtn.textContent = '＋ 追加';
  addBtn.addEventListener('click', () => addMokushiRow(rowsContainer, sumDisplay, hiddenInput));
  group.appendChild(addBtn);

  // 初期行を1行追加
  addMokushiRow(rowsContainer, sumDisplay, hiddenInput);

  // OCR連携用セッター：既存行をリセットして1行に値をセット
  hiddenInput._setTotal = (value) => {
    rowsContainer.innerHTML = '';
    addMokushiRow(rowsContainer, sumDisplay, hiddenInput);
    const firstInput = rowsContainer.querySelector('.mokushi-input');
    if (firstInput) {
      firstInput.value = value;
      updateMokushiSum(rowsContainer, sumDisplay, hiddenInput);
    }
  };

  return hiddenInput;
}

function addMokushiRow(rowsContainer, sumDisplay, hiddenInput) {
  const rowNum = rowsContainer.children.length + 1;
  const row = document.createElement('div');
  row.className = 'mokushi-row';

  const rowLabel = document.createElement('span');
  rowLabel.className = 'mokushi-row-label';
  rowLabel.textContent = `${rowNum}本目`;

  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.inputMode = 'numeric';
  input.className = 'mokushi-input';
  input.placeholder = '0';
  input.addEventListener('input', () => updateMokushiSum(rowsContainer, sumDisplay, hiddenInput));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'mokushi-delete-btn';
  deleteBtn.textContent = '×';
  deleteBtn.addEventListener('click', () => {
    row.remove();
    renumberMokushiRows(rowsContainer);
    updateMokushiSum(rowsContainer, sumDisplay, hiddenInput);
  });

  row.appendChild(rowLabel);
  row.appendChild(input);
  row.appendChild(deleteBtn);
  rowsContainer.appendChild(row);
}

function renumberMokushiRows(rowsContainer) {
  Array.from(rowsContainer.children).forEach((row, i) => {
    row.querySelector('.mokushi-row-label').textContent = `${i + 1}本目`;
  });
}

function updateMokushiSum(rowsContainer, sumDisplay, hiddenInput) {
  const inputs = rowsContainer.querySelectorAll('.mokushi-input');
  const values = Array.from(inputs).map(inp => {
    const v = inp.value.trim();
    return v === '' ? 0 : (Number(v) || 0);
  });
  const total = values.reduce((a, b) => a + b, 0);
  hiddenInput.value = total;

  const nonZeroValues = values.filter(v => v > 0);
  if (nonZeroValues.length <= 1) {
    sumDisplay.textContent = `合計：${total} 本`;
  } else {
    const formula = nonZeroValues.join(' + ');
    sumDisplay.textContent = `合計：${formula} = ${total} 本`;
  }

  updateTotals();
}

// ─────────────────────────────────────────
// 便 (ben) の入力行
// ─────────────────────────────────────────
const NUM_FIELDS = [
  { name: 'kensa_num',    label: '検査数',     important: true },
  { name: 'mokushi_haki', label: '目視破棄',   important: true },
  { name: 'kansei_num',   label: '完成数',     important: true },
];

let benCount = 0;

function buildBenRow(benNum) {
  const row = document.createElement('div');
  row.className = 'slot-row card';
  row.dataset.ben = benNum;

  // ヘッダー
  const header = document.createElement('div');
  header.className = 'slot-row-header';
  const title = document.createElement('span');
  title.textContent = `${benNum}瓶`;
  header.appendChild(title);

  if (benNum > 1) {
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'remove-slot-btn';
    rm.title = 'この瓶を削除';
    rm.textContent = '✕';
    rm.addEventListener('click', () => { row.remove(); renumberBens(); updateTotals(); });
    header.appendChild(rm);
  }

  // カメラ読み取りボタン（ヘッダー右端）
  const ocrFileInput = document.createElement('input');
  ocrFileInput.type = 'file';
  ocrFileInput.accept = 'image/jpeg,image/png,image/webp';
  ocrFileInput.capture = 'environment';
  ocrFileInput.style.display = 'none';

  const ocrHeaderBtn = document.createElement('button');
  ocrHeaderBtn.type = 'button';
  ocrHeaderBtn.className = 'btn btn-primary btn-ocr-header';
  ocrHeaderBtn.textContent = '📷 読み取る';
  ocrHeaderBtn.addEventListener('click', () => ocrFileInput.click());
  ocrFileInput.addEventListener('change', () => {
    if (ocrFileInput.files && ocrFileInput.files.length) {
      runHandwrittenOcr(ocrFileInput, row, ocrHeaderBtn);
    }
  });

  header.appendChild(ocrFileInput);
  header.appendChild(ocrHeaderBtn);
  row.appendChild(header);

  // 製品名
  const nameGroup = document.createElement('div');
  nameGroup.className = 'form-group';
  nameGroup.style.marginBottom = '12px';
  const nameLabel = document.createElement('label');
  nameLabel.textContent = '製品名';
  const selectWrap = document.createElement('div');
  selectWrap.className = 'product-select-wrap';
  initProductSelect(selectWrap, `ben${benNum}_product_name`);
  nameGroup.appendChild(nameLabel);
  nameGroup.appendChild(selectWrap);
  row.appendChild(nameGroup);

  // 回転数
  const kaitenGroup = document.createElement('div');
  kaitenGroup.className = 'form-group';
  kaitenGroup.style.marginBottom = '12px';
  const kaitenLabel = document.createElement('label');
  kaitenLabel.textContent = '回転数';
  const kaitenInput = document.createElement('input');
  kaitenInput.type = 'number';
  kaitenInput.name = `ben${benNum}_kaiten_num`;
  kaitenInput.min = '0';
  kaitenInput.value = '0';
  kaitenInput.inputMode = 'numeric';
  kaitenInput.addEventListener('input', updateTotals);
  kaitenGroup.appendChild(kaitenLabel);
  kaitenGroup.appendChild(kaitenInput);
  row.appendChild(kaitenGroup);

  // 数値フィールド
  const grid = document.createElement('div');
  grid.className = 'form-grid';
  grid.style.gridTemplateColumns = 'repeat(3, 1fr)';

  for (const field of NUM_FIELDS) {
    const group = document.createElement('div');
    group.className = 'form-group';

    const label = document.createElement('label');
    label.textContent = field.label;
    if (field.important) label.style.fontWeight = '700';
    group.appendChild(label);

    let ocrTarget; // OCRの適用先

    if (field.name === 'mokushi_haki') {
      // 目視破棄は自動合計ウィジェットを使う
      ocrTarget = buildMokushiWidget(benNum, group);
    } else {
      const input = document.createElement('input');
      input.type = 'number';
      input.name = `ben${benNum}_${field.name}`;
      input.min = '0';
      input.value = '0';
      input.inputMode = 'numeric';
      if (field.important) input.style.fontWeight = '700';
      input.addEventListener('input', updateTotals);
      group.appendChild(input);
      ocrTarget = input;
    }

    grid.appendChild(group);
  }

  row.appendChild(grid);
  return row;
}

function addBen() {
  if (benCount >= 3) return;
  benCount++;
  const container = document.getElementById('bensContainer');
  container.appendChild(buildBenRow(benCount));
  updateTotals();
}

function renumberBens() {
  const rows = document.querySelectorAll('#bensContainer .slot-row');
  rows.forEach((row, i) => {
    const num = i + 1;
    row.dataset.ben = num;
    row.querySelector('.slot-row-header span').textContent = `${num}瓶`;
    // フィールド name 属性を更新
    row.querySelectorAll('[name]').forEach(el => {
      el.name = el.name.replace(/^ben\d+_/, `ben${num}_`);
    });
  });
  benCount = rows.length;
}

// ─────────────────────────────────────────
// リアルタイム合計計算
// ─────────────────────────────────────────
function updateTotals() {
  const rows = document.querySelectorAll('#bensContainer .slot-row');
  if (rows.length === 0) {
    document.getElementById('totalCard').style.display = 'none';
    return;
  }

  let kensa = 0, mokushi = 0, kansei = 0;

  rows.forEach((row, i) => {
    const n = i + 1;
    kensa   += getNumByName(`ben${n}_kensa_num`);
    mokushi += getNumByName(`ben${n}_mokushi_haki`);
    kansei  += getNumByName(`ben${n}_kansei_num`);
  });

  const totalDefects = mokushi;
  const defectRate = kensa > 0 ? (totalDefects / kensa * 100).toFixed(1) + '%' : '-';
  const unknown = kensa - (totalDefects + kansei);

  const card = document.getElementById('totalCard');
  card.style.display = '';

  document.getElementById('totalsDisplay').innerHTML = `
    <div class="total-item">
      <div class="total-label">検査数</div>
      <div class="total-value">${kensa.toLocaleString()}</div>
    </div>
    <div class="total-item">
      <div class="total-label">完成数</div>
      <div class="total-value">${kansei.toLocaleString()}</div>
    </div>
    <div class="total-item">
      <div class="total-label">合計破棄</div>
      <div class="total-value">${totalDefects.toLocaleString()}</div>
    </div>
    <div class="total-item">
      <div class="total-label">破棄率</div>
      <div class="total-value">${defectRate}</div>
    </div>
    <div class="total-item ${unknown < 0 ? 'alert-total' : ''}">
      <div class="total-label">不明数${unknown < 0 ? ' ⚠️' : ''}</div>
      <div class="total-value">${unknown.toLocaleString()}</div>
    </div>
  `;
}

// ─────────────────────────────────────────
// 3直の夜勤通知
// ─────────────────────────────────────────
document.getElementById('shift').addEventListener('change', function () {
  const notice = document.getElementById('nightShiftNotice');
  const hour = new Date().getHours();
  const isNight = hour >= 0 && hour <= 5;
  notice.classList.toggle('show', this.value === '3直' && isNight);
});

// ─────────────────────────────────────────
// OCR: 手書き表（添付①）
// ─────────────────────────────────────────
let pendingOcrApply = null;

async function runHandwrittenOcr(fileInput, benRow, btn) {
  if (!fileInput.files || !fileInput.files.length) {
    alert('カメラで撮影するか、画像ファイルを選択してください。');
    return;
  }
  const origText = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';

  try {
    const formData = new FormData();
    formData.append('image', fileInput.files[0]);
    const res = await fetch('/api/ocr/handwritten', { method: 'POST', body: formData });
    const json = await res.json();
    if (!res.ok) { alert(json.message || '自動読み取りが一時的に使用できません。手入力をお願いします。'); return; }
    showOcrDialog(json.data, benRow);
  } catch {
    alert('自動読み取りが一時的に使用できません。手入力をお願いします。');
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
}

// OCRで認識できるフィールド一覧（ダイアログのドロップダウン用）
const OCR_FIELDS = [
  { key: 'kensa_num',    label: '検査数' },
  { key: 'mokushi_haki', label: '目視破棄' },
  { key: 'kansei_num',   label: '完成数' },
];

/** ドロップダウンの <option> を生成 */
function buildFieldOptions(selected) {
  const opts = [{ value: '', label: '（使用しない）' }, ...OCR_FIELDS];
  return opts.map(o =>
    `<option value="${o.value}"${o.value === (selected || '') ? ' selected' : ''}>${esc(o.label)}</option>`
  ).join('');
}

/**
 * ハイブリッド認識ダイアログ
 * - 検出された各数値に「どの項目へ割り当てるか」のドロップダウンを表示
 * - AIが推定した項目はあらかじめ選択状態
 */
function showOcrDialog(data, benRow) {
  const dialog = document.getElementById('ocrDialog');
  const body = document.getElementById('ocrDialogBody');
  const numbers = Array.isArray(data.numbers) ? data.numbers : [];

  let html = '';

  if (data.overall_confidence === 'low') {
    html += `<div class="ocr-warning">⚠️ 読み取り精度が低い可能性があります。内容をご確認ください。</div>`;
  }

  if (numbers.length === 0) {
    html += `<p class="ocr-empty">数値が検出されませんでした。もう一度撮り直してください。</p>`;
  } else {
    html += `<div class="ocr-assign-header"><span>検出した数値</span><span>割り当て先</span></div>`;
    html += `<div class="ocr-assign-list">`;
    numbers.forEach((item, i) => {
      const confLow = item.confidence === 'low';
      const labelHint = item.label_found
        ? `<span class="ocr-label-hint">${esc(item.label_found)}</span>` : '';
      html += `<div class="ocr-assign-row${confLow ? ' ocr-row-low' : ''}" data-row="${i}">
        <div class="ocr-assign-val">
          <input type="number" class="ocr-num-input" min="0" value="${item.value ?? ''}">
          ${labelHint}
        </div>
        <select class="ocr-field-select">${buildFieldOptions(item.field_guess)}</select>
      </div>`;
    });
    html += `</div>`;
  }

  body.innerHTML = html;
  dialog.style.display = 'flex';

  pendingOcrApply = () => {
    const n = benRow.dataset.ben;

    body.querySelectorAll('.ocr-assign-row').forEach(rowEl => {
      const val = rowEl.querySelector('.ocr-num-input').value.trim();
      const field = rowEl.querySelector('.ocr-field-select').value;
      if (!field || val === '') return;

      const numVal = Number(val) || 0;

      if (field === 'mokushi_haki') {
        const hiddenInput = document.querySelector(`[name="ben${n}_mokushi_haki"]`);
        if (hiddenInput && typeof hiddenInput._setTotal === 'function') {
          hiddenInput._setTotal(numVal);
        }
      } else {
        const el = document.querySelector(`[name="ben${n}_${field}"]`);
        if (el) el.value = numVal;
      }
    });

    updateTotals();
    closeOcrDialog();
  };
  document.getElementById('ocrApplyBtn').onclick = pendingOcrApply;
}

function closeOcrDialog() {
  document.getElementById('ocrDialog').style.display = 'none';
  pendingOcrApply = null;
}

// ─────────────────────────────────────────
// 便追加ボタン
// ─────────────────────────────────────────
const addBenBtn = document.getElementById('addBenBtn');
if (addBenBtn) {
  addBenBtn.addEventListener('click', addBen);
}

// ─────────────────────────────────────────
// フォーム送信
// ─────────────────────────────────────────
document.getElementById('submitForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  hideAlert();

  const shift = document.getElementById('shift').value;
  const line = document.getElementById('line').value;
  const production_date = document.getElementById('production_date').value;

  if (!shift) { showAlert('error', '直を選択してください。'); return; }
  if (!line) { showAlert('error', 'ラインを選択してください。'); return; }
  if (!production_date) { showAlert('error', '生産年月日を入力してください。'); return; }

  const rows = document.querySelectorAll('#bensContainer .slot-row');
  if (rows.length === 0) { showAlert('error', '便を1つ以上入力してください。'); return; }

  const products = [];
  rows.forEach((row, i) => {
    const n = i + 1;
    const product = {
      slot: n,
      product_name: getVal(`ben${n}_product_name`),
      kaiten_num: getNumByName(`ben${n}_kaiten_num`),
      kensa_num:  getNumByName(`ben${n}_kensa_num`),
      mokushi_haki: getNumByName(`ben${n}_mokushi_haki`),
      kansei_num: getNumByName(`ben${n}_kansei_num`),
    };

    const hasContent = product.product_name !== '' || product.kaiten_num !== 0 || product.kensa_num !== 0 || product.mokushi_haki !== 0 || product.kansei_num !== 0;
    if (hasContent) {
      products.push(product);
    }
  });

  if (products.length === 0) {
    showAlert('error', '少なくとも1つの瓶の項目を入力してください。');
    return;
  }

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> 送信中...';
  document.getElementById('progressWrap').classList.add('show');
  document.getElementById('progressFill').style.width = '60%';

  try {
    const res = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ production_date, line, shift, products }),
    });
    const json = await res.json();

    document.getElementById('progressFill').style.width = '100%';
    await new Promise(r => setTimeout(r, 300));

    if (res.ok) {
      showAlert('success', json.message);
      resetForm();
    } else {
      showAlert('error', json.message || 'インターネット接続を確認し、もう一度送信ボタンを押してください。');
    }
  } catch {
    showAlert('error', 'インターネット接続を確認し、もう一度送信ボタンを押してください。');
  } finally {
    btn.disabled = false;
    btn.textContent = '送信する';
    document.getElementById('progressWrap').classList.remove('show');
    document.getElementById('progressFill').style.width = '0%';
  }
});

// ─────────────────────────────────────────
// ユーティリティ
// ─────────────────────────────────────────
function resetForm() {
  document.getElementById('submitForm').reset();
  document.getElementById('bensContainer').innerHTML = '';
  benCount = 0;
  document.getElementById('totalCard').style.display = 'none';
  document.getElementById('nightShiftNotice').classList.remove('show');
  addBen(); // 1便を初期表示
}

function getVal(name) {
  const el = document.querySelector(`[name="${name}"]`);
  return el ? el.value.trim() : '';
}
function getNumByName(name) {
  const el = document.querySelector(`[name="${name}"]`);
  if (!el) return 0;
  const v = el.value.trim();
  return v === '' ? 0 : Number(v) || 0;
}
function showAlert(type, msg) {
  const el = document.getElementById('alertBox');
  el.className = `alert alert-${type} show`;
  el.textContent = msg;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function hideAlert() {
  const el = document.getElementById('alertBox');
  el.className = 'alert';
  el.textContent = '';
}
function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ─────────────────────────────────────────
// 初期化
// ─────────────────────────────────────────
(async () => {
  await loadProducts();
  // 今日の日付
  document.getElementById('production_date').value = new Date().toISOString().slice(0, 10);
  // 3便を初期表示
  addBen();
  addBen();
  addBen();
})();
