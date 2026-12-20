// 送信先と鍵の設定。これをコピーして secrets.js を作り、実際の値を入れる。
// secrets.js は .gitignore で git 管理外にしてある。

// 主の送信先（受け口）。本文は AES-256-GCM で暗号化して送る。
export const ENDPOINT_URL = "https://example.com/message-<ランダムな文字列>";

// フォールバック: スマホ内 MacroDroid ローカルHTTPトリガー → メール転送。
// 使わない場合は空文字列にする。
export const FALLBACK_URL = "http://127.0.0.1:8080/muse-message-<ランダムな文字列>";

// 共有シークレット（受け口側と合わせる。空ならヘッダを付けない）
export const SHARED_SECRET = "";

// AES-256-GCM の鍵（32バイトをbase64化したもの）。
// 例: openssl rand -base64 32
export const ENCRYPTION_KEY_B64 = "";
