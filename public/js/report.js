'use strict';

// 今日の日付をデフォルト
(function () {
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('reportDate').value = today;
  document.getElementById('listDate').value = today;
})();

const LINES = ['1F', '2F', '3F'];
const SHIFTS = ['1直', '2直', '3直'];
const NUM_COLS = ['kaiten_num', 'rare_haki', 'kensa_num', 'kbi_haki', 'qrc_haki', 'mokushi_haki', 'kansei_num', 'sairyu_num'];
const COL_LABELS = {
  kaiten_num: '回転数', rare_haki: 'ラレ', kensa_num: '検査数',
  kbi_haki: 'KBI破棄', qrc_haki: 'QRC破棄', mokushi_haki: '目視破棄',
  total_defects: '合計破棄', kansei_num: '完成数', sairyu_num: '再流',
  defect_rate_display: '破棄率', unknown_count: '不明数',
};

async function loadReport() {
  const date = document.getElementById('reportDate').value;
  if (!date) return;

  const area = document.getElementById('reportArea');
  area.innerHTML = '<p class="empty-msg">読み込み中...</p>';

  try {
    const res = await fetch(`/api/reports/daily?date=${date}`);
    const json = await res.json();

    if (!res.ok) {
      area.innerHTML = `<p class="empty-msg">${json.message}</p>`;
      return;
    }

    const grid = json.data;
    const allCols = ['product_name', ...NUM_COLS, 'total_defects', 'defect_rate_display', 'unknown_count'];

    let html = '<div class="table-scroll"><table class="report-table"><thead><tr>';
    html += '<th>ライン</th><th>直</th><th>スロット/集計</th><th>製品名</th>';
    for (const col of NUM_COLS) html += `<th>${COL_LABELS[col]}</th>`;
    html += `<th>${COL_LABELS.total_defects}</th><th>${COL_LABELS.defect_rate_display}</th><th>${COL_LABELS.unknown_count}</th>`;
    html += '</tr></thead><tbody>';

    for (const line of LINES) {
      let lineRowCount = 0;
      for (const shift of SHIFTS) {
        const cell = grid[line][shift];
        lineRowCount += (cell.slots.length || 1) + 1; // slots + 合計行
      }

      let lineFirst = true;
      for (const shift of SHIFTS) {
        const cell = grid[line][shift];
        const rowCount = (cell.slots.length || 1) + 1;
        let shiftFirst = true;

        if (cell.slots.length === 0) {
          html += `<tr class="row-shift">`;
          if (lineFirst) { html += `<td class="row-line" rowspan="${lineRowCount}">${line}</td>`; lineFirst = false; }
          html += `<td rowspan="${rowCount}">${shift}</td><td colspan="${allCols.length}">（データなし）</td></tr>`;
          html += `<tr class="row-total">`;
          if (lineFirst) { html += `<td class="row-line" rowspan="${lineRowCount}">${line}</td>`; lineFirst = false; }
          html += `<td>合計</td><td colspan="${allCols.length}">-</td></tr>`;
          continue;
        }

        for (const slot of cell.slots) {
          html += `<tr>`;
          if (lineFirst) { html += `<td class="row-line" rowspan="${lineRowCount}">${line}</td>`; lineFirst = false; }
          if (shiftFirst) { html += `<td class="row-shift" rowspan="${rowCount}">${shift}</td>`; shiftFirst = false; }
          html += `<td>製品${slot.slot}</td>`;
          html += `<td>${esc(slot.product_name)}</td>`;
          for (const col of NUM_COLS) html += `<td>${slot[col] ?? 0}</td>`;
          html += `<td>${slot.total_defects ?? 0}</td>`;
          html += `<td>${slot.defect_rate_display ?? '-'}</td>`;
          html += `<td>${slot.unknown_count ?? 0}</td>`;
          html += '</tr>';
        }

        // 合計行
        const t = cell.totals;
        html += `<tr class="row-total">`;
        if (lineFirst) { html += `<td class="row-line" rowspan="${lineRowCount}">${line}</td>`; lineFirst = false; }
        if (shiftFirst) { html += `<td class="row-shift" rowspan="${rowCount}">${shift}</td>`; shiftFirst = false; }
        html += `<td>合計</td><td>-</td>`;
        for (const col of NUM_COLS) html += `<td>${t[col] ?? 0}</td>`;
        html += `<td>${t.total_defects ?? 0}</td>`;
        html += `<td>${t.defect_rate_display ?? '-'}</td>`;
        html += `<td>${t.unknown_count ?? 0}</td>`;
        html += '</tr>';
      }
    }

    html += '</tbody></table></div>';
    area.innerHTML = html;
  } catch (err) {
    area.innerHTML = '<p class="empty-msg">しばらく時間をおいてから、もう一度お試しください。</p>';
  }
}

async function downloadPdf() {
  const date = document.getElementById('reportDate').value;
  if (!date) { alert('日付を選択してください。'); return; }

  const btn = document.getElementById('pdfBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,0.4); border-top-color:white"></span> 帳票作成中...';

  try {
    const res = await fetch(`/api/pdf/daily?date=${date}`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json.message || '帳票の作成に失敗しました。もう一度お試しください。');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report_${date}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    alert('帳票の作成に失敗しました。もう一度お試しください。');
  } finally {
    btn.disabled = false;
    btn.textContent = '帳票PDF出力';
  }
}

async function loadList() {
  const date = document.getElementById('listDate').value;
  if (!date) return;

  const area = document.getElementById('listArea');
  area.innerHTML = '<p class="empty-msg">読み込み中...</p>';

  try {
    const res = await fetch(`/api/submissions?date=${date}`);
    const json = await res.json();
    if (!res.ok || json.data.length === 0) {
      area.innerHTML = '<p class="empty-msg">データが見つかりませんでした。</p>';
      return;
    }

    let html = '<div class="table-scroll"><table class="report-table"><thead><tr>';
    html += '<th>ID</th><th>ライン</th><th>直</th><th>スロット</th><th>製品名</th>';
    html += '<th>検査数</th><th>合計破棄</th><th>破棄率</th><th>完成数</th><th>不明数</th>';
    html += '<th>登録日時</th><th>操作</th>';
    html += '</tr></thead><tbody>';

    for (const r of json.data) {
      html += `<tr>
        <td>${r.id}</td><td>${r.line}</td><td>${r.shift}</td><td>${r.slot}</td>
        <td>${esc(r.product_name)}</td>
        <td>${r.kensa_num}</td><td>${r.total_defects}</td>
        <td>${r.defect_rate_display}</td><td>${r.kansei_num}</td>
        <td>${r.unknown_count}</td>
        <td style="font-size:0.8rem">${r.submitted_at.replace('T', ' ').slice(0, 19)}</td>
        <td>
          <button class="btn btn-danger" style="padding:4px 10px; font-size:0.8rem" onclick="deleteRecord(${r.id})">削除</button>
        </td>
      </tr>`;
    }

    html += '</tbody></table></div>';
    area.innerHTML = html;
  } catch {
    area.innerHTML = '<p class="empty-msg">しばらく時間をおいてから、もう一度お試しください。</p>';
  }
}

async function deleteRecord(id) {
  if (!confirm(`ID:${id} のデータを削除しますか？この操作は元に戻せません。`)) return;

  try {
    const res = await fetch(`/api/submissions/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (res.ok) {
      showAlert('success', json.message);
      loadList();
    } else {
      showAlert('error', json.message);
    }
  } catch {
    showAlert('error', 'しばらく時間をおいてから、もう一度お試しください。');
  }
}

function showAlert(type, msg) {
  const el = document.getElementById('alertBox');
  el.className = `alert alert-${type} show`;
  el.textContent = msg;
  setTimeout(() => { el.className = 'alert'; }, 4000);
}

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
