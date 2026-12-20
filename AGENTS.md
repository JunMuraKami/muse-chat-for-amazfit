# AGENTS.md — AIエージェント向けのビルド手順

このリポジトリは、AIエージェントが利用者に代わってビルドすることを想定している。
上から順に進めること。**「人に聞く」「人が操作する」と書いた所では、自分で値を作ったり先へ進めたりせず、止まって利用者に頼むこと。**

## 0. これは何か

- Amazfit Active 2（Round）用のZepp OSミニプログラム。ウォッチの音声入力で話した文を、スマホのZeppアプリ（Side Service）経由で受け口へPOSTする
- 成果物は `dist/<appId>-Muse_Chat-<版>-<日時>.zab`。開発者モードでウォッチにインストールする
- 対応機種はActive 2 Roundだけ。他の機種向けは README の「対応機種」を参照
- このファイルは「このリポジトリをビルドしてウォッチにインストールする」までを扱う。受け口の設置、スマホアプリ（muse-link-for-amazfit）、MacroDroidのメール転送、受け取った文の読み取りと復号までの全体の流れは [AGENT-SETUP.md](AGENT-SETUP.md) を参照

## 1. 必要なもの

- Node.js（v24で動作確認済み）と npm
- Zeus CLI（npmパッケージ名 `@zeppos/zeus-cli`）

```sh
npm install -g @zeppos/zeus-cli
```

- **`npx zeus` は使わない。** npmにある無関係の `zeus` パッケージが実行されることがある
- **Windows の PowerShell では `zeus` ではなく `zeus.cmd` と打つ。** `zeus` だと `zeus.ps1` が呼ばれ、実行ポリシーで止まる

## 2. 依存パッケージをインストールする

```sh
npm install
```

## 3. 設定ファイルを作る（人に聞く）

```sh
cp app-side/secrets.example.js app-side/secrets.js
```

`app-side/secrets.js` に入れる値は、**利用者に聞く**。推測したり、見本の値のまま進めたりしない。見本の値のままでもビルドは通るが、そのウォッチアプリはどこにも送れない。

| 名前 | 中身 | 聞くこと |
| --- | --- | --- |
| `ENDPOINT_URL` | 受け口（サーバー）のURL。秘密のパスを含む | 受け口のURL。なければ空でよい |
| `FALLBACK_URL` | スマホ内MacroDroidのHTTPトリガーのURL（メール転送） | 使うか、使うならURL |
| `ENCRYPTION_KEY_B64` | AES-256-GCMの鍵（32バイトをbase64） | 既存の鍵があるか。なければ `openssl rand -base64 32` で作ってよいか（受け口側にも同じ鍵が要る） |
| `SHARED_SECRET` | `X-Muse-Secret` ヘッダの値 | 受け口がこのヘッダを確かめる場合だけ。普通は空 |

送り方の決まり：

- サーバーへは必ず暗号文で送る。鍵が空なら、サーバーへは送らない
- メール（フォールバック）へは平文で送る

`secrets.js` は git 管理外（`.gitignore` 済み）。**コミットしない。チャットやログに値をそのまま書き出さない。**

## 4. appId を合わせる（人に聞く）

`app.json` の `app.appId` は、元の作者の値になっている。利用者の Zepp 開発者アカウントで発行したミニプログラムの appId に替える。

- 発行は Zepp の開発者コンソールで、利用者自身が行う
- 利用者に appId を聞き、`app.json` を書き換える

## 5. ビルドする

```sh
zeus build        # Windows PowerShell では zeus.cmd build
```

- 成功すると `dist/` に `.zab` ができる。**`.zab` ができたことを確かめてから「できた」と報告する**
- 「New version available!」の表示は無視してよい

## 6. ウォッチにインストールする（人が操作する）

```sh
zeus preview      # Windows PowerShell では zeus.cmd preview
```

ここから先は、利用者の操作が要る。エージェントは、何をしてほしいかを伝えて待つ。

1. 初めての時は、Zeppアカウントへのログインを求められる（ブラウザが開く）。**ログインは利用者が行う**
2. 「Which device would you like to preview?」と機種の選択が出る。矢印キーで選んで Enter を押す（Active 2 Round 1つだけなら Enter だけ）。キー入力を送れないエージェントは、利用者に Enter を押してもらう
3. QRコードが出る。**利用者が、スマホのZeppアプリの開発者モードで読み取る**。これでウォッチにインストールされる

開発者モードの有効にし方と読み取りの手順は、README の「ウォッチにインストールする（Zeppアプリの開発者モード）」にある。利用者がまだ開発者モードを使ったことがなければ、その節を案内する。

## よくあるエラー

| 表示 | 原因と対処 |
| --- | --- |
| `Could not resolve "./secrets"` / `Build package error, the package name is undefined` | `app-side/secrets.js` がない。手順3をやる |
| `zeus.ps1` を読み込めない（「スクリプトの実行が無効」など） | Windows PowerShell の実行ポリシー。`zeus.cmd` を使う |
| `zeus: command not found` | Zeus CLI が入っていない。手順1をやる |
| ウォッチに「音声入力APIが使えないみたい」 | ファームウェアに keyboard API がない。ウォッチのファームウェアを更新する |
| ウォッチに「送信失敗 暗号化キーが…」 | 鍵が空で、フォールバックもない。手順3の値を確かめる |
