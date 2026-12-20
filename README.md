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

- 暗号化キーを設定すると、本文はAES-256-GCMで暗号化して送る。受け口に残るのは暗号文だけになる。キーが空なら平文で送る
- 直接送信に失敗したら（5秒で打ち切り）、スマホ内MacroDroid経由のメール転送にフォールバックできる。フォールバックへは平文で送る
- 主の送信先が5秒を過ぎてから受け取っていた場合は、両方に届くことがある。メッセージには送信時刻 `ts` が入っているので、読む側で `ts` を見て重複を除く
- 受け口のサンプルは [muse-link-for-amazfit](https://github.com/JunMuraKami/muse-link-for-amazfit) の `receiver-sample.php` を参照

## 設定

1. `app-side/secrets.example.js` をコピーして `app-side/secrets.js` を作る
2. 送信先URL、フォールバックURL、共有シークレット、暗号化キーを入れる
   - 暗号化キーは32バイトをbase64化したもの。例：`openssl rand -base64 32`
   - `secrets.js` はgit管理外。公開しないこと
   - フォールバックを使わない場合は `FALLBACK_URL` を空文字列にする
   - `SHARED_SECRET` は、受け口が `X-Muse-Secret` ヘッダを確かめる場合だけ設定する。`receiver-sample.php` はURLのパスで秘密を確かめるので、使わない
3. `app.json` の `appId` を自分のZepp開発者アカウントで発行したものに変える

## ビルド

Zepp OSの開発ツール（Zeus CLI、npmパッケージ名 `@zeppos/zeus-cli`）でビルドし、開発者モードで時計にインストールする。

```sh
npm install -g @zeppos/zeus-cli
npm install
zeus build      # ビルドだけ
zeus preview    # QRコードを出し、Zeppアプリで読み取って時計に入れる
```

`npx zeus` は使わないこと。npmにある無関係の `zeus` パッケージが実行されることがある。

## 対応機種

- Amazfit Active 2（Round）のみ。画面の幅を466pxに決め打ちしている
- 音声入力（システムキーボード）を使うため、Zepp OS API 4.0以上が必要

## 状態表示

- 送信できます／送信する文がありません
- 送信中…／送信しました／送信失敗（理由つき。例：`送信失敗 HTTP 404`）／応答なし

送信に成功すると入力文は消える。送信中は送信ボタンを押しても何も起きない（二重送信を防ぐ）。

## 注意

- 日本語キーボードがない機種でも、音声入力では日本語が入る
- 自己責任で使うこと

## ライセンス

MIT License。詳しくは [LICENSE](LICENSE) を参照。
