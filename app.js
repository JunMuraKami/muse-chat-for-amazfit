import { BaseApp } from "@zeppos/zml/base-app";

App(
  BaseApp({
    globalData: {},
    onCreate(options) {
      console.log("muse-chat app on create");
    },
    onDestroy(options) {
      console.log("muse-chat app on destroy");
    },
  })
);
