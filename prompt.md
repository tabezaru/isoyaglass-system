追加資料（GASソースコードおよび既存スプレッドシートの構造）の確認が完了しました。

[cite_start]現在のGASでは、`onFormSubmit`によるトリガー実行 [cite: 14][cite_start]、および「3直（深夜勤）の日付補正ロジック」 [cite: 22, 23, 24][cite_start]、そしてスプレッドシート上の特定の行（11行目、19行目、27行目など）へ直接書き込む座標指定ロジック [cite: 26, 27, 28, 29, 30, 31] が中心となっています。

これを踏まえ、自律型エージェント（Claude Code）が迷わず開発を完遂できる**「Node.js移行用マスター・プロンプト」**を生成しました。

---

## 🤖 Claude Code 開発命令書: 生産管理DXシステムへの完全移行

### 1. 開発ミッション
[cite_start]既存のGoogle Apps Script（GAS） [cite: 10] [cite_start]とスプレッドシート [cite: 61] で運用されている「ライン別直別破棄欠点集計システム」を、Node.js + SQLite環境へリプレイスせよ。特に、現場の「3直補正」と「特定行への流し込み」の仕様を完全に継承すること。

### 2. コア・ロジックの移植仕様

#### [cite_start]① 3直（深夜勤）日付補正の再現 [cite: 22, 23, 24]
* **条件**: 入力された`shift`が「3直」であり、かつシステム送信時刻（`timestamp`）が `00:00:00` から `05:59:59` の間である場合。
* **処理**: ユーザーが選択した「生産年月日」から **1日減算** してDBに保存すること。
* **目的**: 深夜に前日分の報告を行う現場の実態に合わせるため。

#### [cite_start]② 書き込み先座標の正規化（DBスキーマ設計） [cite: 26-32]
GASでは行番号をハードコーディングしているが、Node.js版では以下のメタデータを持つSQLiteテーブルを設計せよ。
* [cite_start]`line` (1F/2F/3F) [cite: 17]
* [cite_start]`shift` (1直/2直/3直) [cite: 17]
* [cite_start]`product_name`, `kaiten_num`, `rare_haki`, `kensa_num`, `kbi_haki`, `qrc_haki`, `mokushi_haki`, `kansei_num`, `sairyu_num` [cite: 18, 19, 20, 21]
* [cite_start]※ 各「ライン×直」につき最大2製品まで入力可能な枠を確保すること [cite: 33]。

#### [cite_start]③ 計算エンジンの実装（スプレッドシート関数の代替） [cite: 34, 35, 79]
以下の計算をバックエンド（またはView側）で自動実行すること。
* **合計破棄数**: `kbi_haki + qrc_haki + mokushi_haki`
* [cite_start]**破棄率**: `(合計破棄数 / kensa_num) * 100` （`kensa_num`が0の場合は`0`または`-`を返すこと） [cite: 84, 87]
* **不明数**: `kensa_num - (合計破棄数 + kansei_num)`

### 3. 技術スタック & ファイル構成
* **Backend**: Node.js (Express)
* **DB**: SQLite (`better-sqlite3`)
* [cite_start]**OCR Integration**: `Claude 3.5 Sonnet (Vision API)` を使い、再検査報告書の画像から「良品数」「不良数」を自動抽出するエンドポイントを作成せよ [cite: 2]。
* [cite_start]**PDF Engine**: `Puppeteer` を使用。既存の「A4横レイアウト」 [cite: 8] [cite_start]をHTML/CSSで再現し、管理者用メニューからオンデマンドで生成可能にすること [cite: 13, 36]。

### 4. 既存コードからの重要引用（ロジックの核）
```javascript
// GASより移植すべき「書き込み開始行」の定義表
[cite_start]// 1F -> 1直:11, 2直:13, 3直:15 [cite: 26, 27]
[cite_start]// 2F -> 1直:19, 2直:21, 3直:23 [cite: 28, 29]
[cite_start]// 3F -> 1直:27, 2直:29, 3直:31 [cite: 30, 31]
```
※ Node.js版では、これらを `config/layout.json` 等に外部出しし、将来的なライン増設に対応せよ。

### [cite_start]5. 現場マニュアルの精神を継承 [cite: 6, 7]
* [cite_start]**「マニュアルの体温」**: エラーメッセージは「データが入りません」ではなく、「インターネット接続を確認し、もう一度送信ボタンを押してください」といった、現場スタッフに寄り添った表現にすること [cite: 8]。

---

この仕様書を Claude Code に読み込ませれば、即座にプロジェクトの骨組みを作り始めます。準備が整いましたら、開発をスタートさせましょうか？
