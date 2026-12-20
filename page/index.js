// Muse Chat — Amazfit用ミニプログラム
// システムキーボードの音声入力 (inputType.VOICE) で話した文を、
// Side Service 経由で受け口へ送る。
import * as hmUI from "@zos/ui";
import { log as Logger } from "@zos/utils";
import { BasePage } from "@zeppos/zml/base-page";

const logger = Logger.getLogger("muse-chat");

const W = 466; // Active 2 Round の画面幅

let pendingText = ""; // 送信待ちテキスト
let resultWidget = null; // 認識結果 / 送信待ち表示
let statusWidget = null; // 送信結果表示
let sending = false; // 送信中は送信ボタンを無視する（二重送信を防ぐ）

function setResult(text) {
  if (resultWidget) resultWidget.setProperty(hmUI.prop.TEXT, text);
}
function setStatus(text) {
  if (statusWidget) statusWidget.setProperty(hmUI.prop.TEXT, text);
}

// 失敗の理由を短く添える（例: 送信失敗 HTTP 404）。表示欄は1行なので切り詰める。
function failureText(error) {
  const reason = String(error || "").replace(/^Error:\s*/, "");
  if (!reason) return "送信失敗";
  return "送信失敗 " + (reason.length > 12 ? reason.slice(0, 12) + "…" : reason);
}

function makeButton(page, y, text, color, onClick) {
  return hmUI.createWidget(hmUI.widget.BUTTON, {
    x: (W - 320) / 2,
    y,
    w: 320,
    h: 64,
    text_size: 32,
    radius: 32,
    normal_color: color,
    press_color: 0x666666,
    text,
    click_func: onClick,
  });
}

Page(
  BasePage({
    state: {},

    build() {
      // タイトル
      hmUI.createWidget(hmUI.widget.TEXT, {
        x: 0,
        y: 36,
        w: W,
        h: 56,
        color: 0xffffff,
        text_size: 40,
        align_h: hmUI.align.CENTER_H,
        text: "Muse Chat",
      });

      // 認識結果 / 送信待ちテキスト
      resultWidget = hmUI.createWidget(hmUI.widget.TEXT, {
        x: 53,
        y: 100,
        w: W - 106,
        h: 84,
        color: 0xffd7f2,
        text_size: 30,
        align_h: hmUI.align.CENTER_H,
        align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP,
        text: "音声入力で話してね",
      });

      // 音声入力ボタン
      makeButton(this, 210, "音声入力", 0x7b4bb7, () => this.openVoiceInput());

      // 送信ボタン
      makeButton(this, 300, "送信", 0x2e7d32, () => this.sendPending());

      // 送信結果
      statusWidget = hmUI.createWidget(hmUI.widget.TEXT, {
        x: 83,
        y: 378,
        w: W - 166,
        h: 40,
        color: 0xa5d6a7,
        text_size: 28,
        align_h: hmUI.align.CENTER_H,
        text: "",
      });
    },

    openVoiceInput() {
      const { createKeyboard, deleteKeyboard, inputType } = hmUI;
      if (typeof createKeyboard !== "function" || !inputType) {
        // ファームウェアに keyboard API が無い場合（Active 2 系の既知の欠落報告あり）
        setResult("音声入力APIが使えないみたい");
        setStatus("");
        logger.log("createKeyboard/inputType unavailable");
        return;
      }
      try {
        createKeyboard({
          inputType: inputType.VOICE,
          onComplete: (kb, result) => {
            deleteKeyboard();
            const text = (result && (result.data || result.text)) || "";
            logger.log("voice result:", text);
            if (text) {
              pendingText = text;
              setResult(text);
              setStatus("送信できます");
            } else {
              setResult("聞き取れなかったみたい");
            }
          },
          onCancel: () => {
            deleteKeyboard();
            logger.log("voice input cancelled");
          },
        });
      } catch (e) {
        logger.log("createKeyboard error:", e);
        setResult("音声入力を開けなかった");
        setStatus("エラー");
      }
    },

    sendPending() {
      if (sending) return;
      if (!pendingText) {
        setStatus("送信する文がありません");
        return;
      }
      const text = pendingText;
      sending = true;
      setStatus("送信中…");
      // BasePage.request は MessageBuilder 経由で Side Service に届く
      this.request({
        method: "SEND_MESSAGE",
        params: { text, ts: Date.now() },
      })
        .then((data) => {
          sending = false;
          logger.log("send result:", JSON.stringify(data));
          if (data && data.ok) {
            setStatus("送信しました");
            pendingText = "";
            setResult("音声入力で話してね");
          } else {
            setStatus(failureText(data && data.error));
          }
        })
        .catch((err) => {
          sending = false;
          logger.log("send error:", err);
          setStatus("応答なし");
        });
    },
  })
);
