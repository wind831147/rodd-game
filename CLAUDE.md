@AGENTS.md

# Claude 專用補充

共用規則一律寫在 `AGENTS.md`，本檔只放 Claude 與 Antigravity 做法不同的地方。

## 讀文件
- 動手前先讀 `rod-idle-3d/docs/HANDOFF.md`，其餘文件依任務需要再讀。
- `CHANGELOG.md` 很長，只讀最上方幾筆，需要追查舊決策時再搜尋關鍵字。
- 文件之間或文件與程式不一致時，以程式和 `HANDOFF.md` 為準，並告訴使用者哪一份過時。

## Skill
- 正本在 `.agents/skills/`，`.claude/skills/` 內是指向正本的連結。只改正本。
- 新增 skill 時，在專案根目錄補上連結：`ln -s ../../.agents/skills/<名稱> .claude/skills/<名稱>`

## Antigravity 專屬指示的替代做法
- **指定 Gemini Helium 模型、`invoke_subagent`、Swarm**（`rod-playtest-telemetry`）：由目前的 Claude 依序執行，先跑 Track 1 遙測，再做 Track 2 瀏覽器試玩。沒有瀏覽器工具時，明說 Track 2 未執行。
- **Nano Banana／`image-generator`**（`arcane-rune-icon-forge`）：走 Path 1，直接用 SVG 完稿。
- **`<artifactDir>`、`<Artifact Directory>`**：改用專案外的暫存資料夾，不要把截圖與遙測檔留在 repo。
- **PowerShell 範例**：在 macOS 上把行尾的 `` ` `` 換成 `\`。

## 推送
- 推上 `main` 會自動部署到線上。`AGENTS.md` 第 4 節的「提交並推送」要等使用者同意才做。
