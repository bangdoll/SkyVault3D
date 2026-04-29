# 3D 星空模擬器

以 Vite + Three.js 製作的互動式地表觀星模擬器，視角是站在地球上仰望夜空。

## 功能

- 全螢幕 3D 夜空、銀河與大氣漸層
- 地平線、地面弧度與遠方剪影
- 可拖曳、重設的地表仰望視角
- 可調整時間速度、星體密度與流星頻率
- 可切換銀河與地平線
- 桌面與手機尺寸響應式控制面板

## 開發

```bash
npm install
npm run dev
```

預設本機網址：

```text
http://localhost:5173/
```

## 驗證

```bash
npm run build
node scripts/verify-scene.mjs
```
