# Muse Chat for Amazfit

Amazfitの時計から、音声入力でMuseへメッセージを送るZepp OSミニプログラム。

通知への返信ではなく、時計から新しく話しかけられるようにするためのもの。Museの返信は通常の通知として時計に届く。

ストア公開はしない。各自でビルドして使う。

## 仕組み

```text
Amazfit（音声入力）
  ↓
Muse Chat（Zepp OSミニプログラム）
  ↓ Side Service / HTTP
自分の受け口（レンタルサーバーのPHP等）
  ↓
Muse
```

- 本文はAES-256-GCMで暗号化して送る。受け口に残るのは暗号文だけ
- 直接送信に失敗したら、スマホ内MacroDroid経由のメール転送にフォールバックできる
- 受け口のサンプルは [muse-link-for-amazfit](https://github.com/JunMuraKami/muse-link-for-amazfit) の `receiver-sample.php` を参照

## 設定

1. `app-side/secrets.example.js` をコピーして `app-side/secrets.js` を作る
2. 送信先URL、フォールバックURL、共有シークレット、暗号化キーを入れる
   - 暗号化キーは32バイトをbase64化したもの。例：`openssl rand -base64 32`
   - `secrets.js` はgit管理外。公開しないこと
3. `app.json` の `appId` を自分のZepp開発者アカウントで発行したものに変える

## ビルド

Zepp OSの開発ツール（zeus）でビルドし、開発者モードで時計にインストールする。

```sh
npm install
npx zeus build
```

## 状態表示

- 送信できます／送信する文がありません
- 送信中…／送信しました／送信失敗／応答なし

送信に成功すると入力文は消える。

## 注意

- 日本語キーボードがない機種でも、音声入力では日本語が入る
- 自己責任で使うこと
