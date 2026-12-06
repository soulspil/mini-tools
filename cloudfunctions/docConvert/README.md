# docConvert

文档格式转换云函数（MD / HTML / DOCX / PDF，HTML 中枢，纯 JS）。

## 部署

1. 用微信开发者工具打开 `dist/dev/mp-weixin` 或 `dist/build/mp-weixin`（需已含 `cloudfunctions/`）。
2. 云开发控制台确认环境 `pocket-tools-d7g40wn2n0324d9b6`。
3. 右键 `cloudfunctions/docConvert` → **上传并部署：云端安装依赖**（勿全量上传本机 node_modules）。
4. **必须把超时改到 ≥60s**（默认 3s，PDF→Word 必超时）：
   - 方式 A：确认本目录 `config.json` 含 `"timeout": 60` 后重新「上传并部署」
   - 方式 B：云开发 → 云函数 → `docConvert` → 版本与配置 → `$LATEST` → 配置 → 高级配置 → 超时时间 60 秒
5. 首次部署后先试 MD→HTML，再试 PDF→Word。

## 说明

- 单文件 ≤10MB；**PDF 输入额外 ≤2MB**（微信云函数内存固定 256MB，无法上调）。
- PDF→Word 走轻量文本 DOCX，不加载 html-to-docx。
- PDF 输入用 `pdfjs-serverless` 按页提取文本（扫描件/无文字层会得到空内容）；体积小也可能含大图/复杂字体，解析峰值内存远大于文件体积。
- PDF 输出为重排文本。
- 转换结果会做 `msgSecCheck` 抽检。
