import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { evacuateUnusedMainModules } from "./scripts/mp-subpackage-evacuate.mjs";

const root = fileURLToPath(new URL("./", import.meta.url));

// 把仓库 cloudfunctions/ 拷进 mp-weixin 产物并登记 cloudfunctionRoot，供开发者工具上传部署云函数。
function copyCloudfunctions() {
  return {
    name: "copy-cloudfunctions",
    closeBundle() {
      if (process.env.UNI_PLATFORM !== "mp-weixin") return;
      const src = root + "cloudfunctions";
      if (!existsSync(src)) return;
      for (const out of [root + "dist/build/mp-weixin", root + "dist/dev/mp-weixin"]) {
        if (!existsSync(out)) continue;
        cpSync(src, out + "/cloudfunctions", { recursive: true });
        const cfgPath = out + "/project.config.json";
        if (!existsSync(cfgPath)) continue;
        const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
        cfg.cloudfunctionRoot = "cloudfunctions/";
        writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
      }
    },
  };
}

// 将主包未使用、仅分包引用的业务 JS 下沉到分包，消除微信「主包未使用的JS」提示。
function evacuateSubpackageModules() {
  return {
    name: "evacuate-subpackage-modules",
    closeBundle() {
      if (process.env.UNI_PLATFORM !== "mp-weixin") return;
      for (const out of [root + "dist/build/mp-weixin", root + "dist/dev/mp-weixin"]) {
        if (!existsSync(out + "/app.js")) continue;
        const r = evacuateUnusedMainModules(out);
        console.log(`[evacuate-subpackage-modules] ${out}:`, r);
      }
    },
  };
}

// 确保 mp-weixin polyfill 在 app.js 最前面执行（先于 vendor）。
function prependMpPolyfill() {
  return {
    name: "prepend-mp-polyfill",
    closeBundle() {
      if (process.env.UNI_PLATFORM !== "mp-weixin") return;
      for (const out of [root + "dist/build/mp-weixin", root + "dist/dev/mp-weixin"]) {
        const appPath = out + "/app.js";
        const polyPath = out + "/polyfills/mp-weixin.js";
        if (!existsSync(appPath) || !existsSync(polyPath)) continue;
        let code = readFileSync(appPath, "utf8");
        code = code.replace(
          /(?:(?:const|var|let)\s+\w+\s*=\s*)?require\(["']\.\/polyfills\/mp-weixin\.js["']\)\s*,?/g,
          "",
        );
        code = code.replace(/;,/g, ";");
        code = code.replace(/,(\s*(?:const|var|let|require|"use strict"))/g, ";$1");
        writeFileSync(appPath, 'require("./polyfills/mp-weixin.js");' + code);
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [uni(), evacuateSubpackageModules(), prependMpPolyfill(), copyCloudfunctions()],
});