# Google 連線設定

[文件索引](README.md) · [專案首頁](../README.md)

Orbit 不需要 Google 帳號即可管理本機任務。要使用 Gmail、Google Calendar、Drive 檔案瀏覽或遠端同步備份時，每位使用者自行申請 OAuth Client ID，於「設定 → Google 連線」填入一次，再按需要啟用服務。

## 本機使用與 Google 授權分開

Orbit 的本機任務不要求先登入 Google；帳號識別及未過期的服務授權各自保存，重開同一網站可接續有效授權，不因重新整理而重新要求同意。授權到期仍可操作本機任務及查看已有快取，背景排程停止 Google API 讀取，不自行開啟授權視窗；按更新、同步或 G 才續接。

目前沒有另外建立 Sign In With Google／ID Token 登入系統。保存基本使用者資訊可以延續畫面上的帳號識別，但不延長 Google API 存取權限。[Google 登入與授權的區分](https://developers.google.com/identity/gsi/web/guides/integrate)。

目前任一主要 Google 服務授權到期時，頁首便顯示 G；這只是續接入口，不代表正在要求使用者授權。個別更新沿用原帳號的 `prompt: ''` 與 `login_hint`。GIS 的 `prompt: 'none'` 是不顯示登入或同意畫面，並不保證不建立彈出視窗；現行 Token Client 仍需使用者操作觸發，沒有加入定時無視窗續期。[GIS 參數](https://developers.google.com/identity/oauth2/web/reference/js-reference)、[Token Model 限制](https://developers.google.com/identity/oauth2/web/guides/use-token-model)。

## 首次設定

1. 在 [Google Cloud Console](https://console.cloud.google.com/) 建立專案，啟用需要的 **Google Calendar API**、**Gmail API**、**Google Drive API**。
2. 設定 Google Auth Platform 的品牌、對象與資料存取權。使用外部測試模式時，加入會操作 Orbit 的測試使用者。
3. 建立類型為「網頁應用程式」的 OAuth 用戶端。
4. 已授權的 JavaScript 來源加入 [https://chiyang.github.io](https://chiyang.github.io)。
5. 複製 Client ID，貼至 Orbit 的「Google 連線」分頁並保存。來源不包含 `/iih-orbit/` 路徑；本機開發的設定見 [開發與部署](development.md)。

「首次設定」說明位於 Google 連線分頁最上方，可展開查看。沒有 Client ID，或只有保存 ID 而未曾授權時，頁首不顯示 G 按鈕，請由設定管理連線。

Client ID 欄位旁的「複製」按鈕可複製目前填寫的 ID，方便在其他裝置設定；欄位空白時按鈕停用，成功後顯示確認訊息。

Orbit 使用 Google Identity Services Token Model，直接由瀏覽器呼叫 REST API，無須 API Key 或 Client Secret。Client ID 是公開設定，不是授權憑證；不要將 Client Secret 填入 Orbit。參考 [建立 Client ID](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) 與 [Token Model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)。

## 各服務的權限與入口

主要 Google 連線的 Client ID 供月曆、郵件、主要檔案瀏覽與同步備份使用；各服務保留自己的帳號與連線紀錄。額外 Drive 來源各自填寫自己的 Client ID，這些來源名稱與獨立 ID 會隨 Drive 資料跨裝置同步，其他裝置接回資料後再分別授權。

| 服務 | 個別連線取得的權限 | 功能設定 |
| --- | --- | --- |
| Google Calendar | 月曆讀取與帳號識別；首次移轉任務時另取得活動寫入權限 | 「Google 月曆」：工作空間綁定、來源與更新頻率 |
| Gmail | 郵件唯讀與帳號識別 | 「Gmail」：郵件使用與更新說明；側欄操作標籤、搜尋與更新 |
| Google Drive 檔案瀏覽 | Drive `drive.metadata.readonly` 與帳號識別 | 「Google Drive」：多個來源、獨立 Client ID／帳號、重新授權、解除連線 |
| 從任務建立文件 | 該來源獨立的 Drive `drive.file`（根位置）或 `drive`（既有資料夾）與帳號識別 | 任務資訊連結「建立文件」：文件／試算表／簡報／Colab、保存位置與部分成功接續 |
| 遠端同步備份 | Drive `drive.file` 與帳號識別 | 「遠端同步備份」：全部工作空間同步、頻率與雲端資料 |

可以在「Google 連線」同一頁分別連線或解除。已有 Client ID 時，各功能分頁上方也直接提供連線、切換帳號／重新授權及解除連線；沒有 ID 時才顯示「前往 Google 連線設定」。右側檔案分頁提供精簡來源切換與續接入口，來源名稱、Client ID、帳號切換與移除集中到「Google Drive」設定分頁。多個來源與原帳號續接的操作見[多個 Drive 檔案來源](drive-file-sources.md)。

文件建立的保存位置直接沿用指定來源既有的 Google 讀取授權，載入站內資料夾列表供瀏覽、搜尋及選取，不需要 Picker、API Key 或專案編號。按建立時才另取得寫入授權：根位置首次使用 `drive.file`，既有資料夾使用可管理整個 Drive 的 `drive`，由 Google 視窗取得同意，需在同意畫面宣告相應 scope。寫入憑證只留在當前頁面，讀取及備份連線仍各自分開。[操作、權限與接續](document-creation-and-cleanup.md#建立授權)。

授權元件準備完成後，按連線才開啟 Google 授權視窗。Calendar 的寫入權限不代表所有月曆都能寫入；移轉只能選擇具有 `writerWithoutPrivateAccess`、`writer` 或 `owner` 權限的月曆。Drive 備份仍以 `drive.file` 管理 Orbit 建立或明確授權的檔案；檔案瀏覽另以 `drive.metadata.readonly` 逐層取得自己的檔案與資料夾資訊，排除 Orbit 備份使用的「IIH Orbit」資料夾。參考 [Drive 權限說明](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)。

## 一次授權全部服務

個別服務上方的「一次授權全部服務」只開啟一個 Google 視窗，以同一帳號申請 Calendar 讀取／移轉、Gmail 讀取、Drive 備份及 Drive 唯讀檔案資訊權限。

全部服務（包含 Calendar 移轉與 Drive 檔案瀏覽權限）連線有效時，這個按鈕改為「目前 Google 全部服務已連線」提示；部分權限未取得時仍提供授權入口，不把部分連線顯示為全部已連線。曾經取得的授權到期時，顯示「重新授權全部服務」。

已保存 Client ID，且目前瀏覽器曾取得的服務授權到期時，頁首顯示 G 按鈕；按下直接開啟相同的全部服務授權流程，不必進入設定。成功後隱藏，取消授權仍保留到期提醒；主動解除服務不觸發提醒。G 按鈕顯示時會隱藏遠端同步按鈕，在窄螢幕也保留。Drive 有資料等待上傳時，仍可按 G 續接原帳號。原本已啟用自動同步的集合會在 Drive 重新連線後接續同步。

頁首 G 在主要服務使用同一已知帳號時，以原帳號提示減少重複授權互動；各主要服務使用不同帳號時，提示到設定分別續接。額外檔案來源各自授權、續接及顯示到期狀態，不由主要「一次授權全部服務」切換其帳號。

頁首 G、立即同步、同步並登出、操作引導、主題、字體、設定及側欄按鈕提供 tooltip，滑鼠停留或鍵盤聚焦都會顯示。同步並登出先開啟確認視窗，確認後才備份及清除資料。

使用「同步並登出」後，只保留 Client ID 與原雲端集合識別，回到原本的空白工作介面。頁首 G 提供登入入口，授權成功便取回原集合並開啟自動同步；不會以空白工作空間建立新集合。原集合有多份不同內容時先讓使用者選擇；找不到、已刪除、網路或授權失敗時保持登出並提供重試。詳見 [同步並登出](backup-and-sync.md#同步並登出)。

- 只同意部分權限時，接續已取得權限的服務，其餘顯示提示。
- 取消授權保留原有連線；各服務仍可之後個別改用其他帳號或解除。
- 此次憑證包含已同意的合併權限，各服務的本機連線紀錄仍分開管理。
- 一般授權本身不建立 Drive 備份，也不啟用自動同步；登出後的 G 登入會接回已保存的原集合。有待上傳資料時，合併授權須使用原本的帳號。
- 關閉設定，或授權期間改變資料、Client ID 或帳號時，舊回覆不會接續連線。

## 授權保存與重新連線

| 服務 | 未過期憑證的本機保存方式 | 重新開啟時 |
| --- | --- | --- |
| Gmail | 目前瀏覽器的 localStorage | 驗證帳號、Client ID、資料世代、權限與原期限後接續 |
| Calendar（讀取及移轉） | 目前瀏覽器的 localStorage，讀取／寫入憑證分開保存 | 關閉後重開，驗證帳號、Client ID、資料世代、權限與原期限後接續 |
| Drive 備份／檔案瀏覽 | 目前瀏覽器的 localStorage，兩種權限各用獨立憑證鍵 | 關閉後重開，驗證帳號、Client ID、資料世代、權限與原期限後接續 |

各服務均可在同一瀏覽器關閉網頁後接續仍有效的憑證，重新整理不需再次授權。有效的舊版 sessionStorage 憑證會在驗證後遷移至 localStorage。離線或網路請求逾時不清除憑證，恢復網路後沿用原連線；啟用 Drive 自動同步時可繼續處理待上傳資料。

原到期時間不延長，沒有背景自動續期。Google 憑證到期或 API 回覆 401 時，清除該服務憑證並提示重新連線；離線或到期時仍可查看已有的 Calendar／Gmail 快取。瀏覽器封鎖或清除網站儲存空間時，無法保證重開後接續。

### 更新時續接原帳號

本工具維持純前端、無後端。授權到期後，可以直接按郵件「更新」、Drive 檔案瀏覽器「重新整理」、遠端備份「重新載入／立即同步」，或月曆「立即同步／更新可用月曆清單」。按鈕會先以該服務原帳號開啟 Google 授權視窗，成功後接續原操作，不需先按 G 或再次更新。原帳號已登入且權限仍有效時，視窗通常會短暫出現後關閉；Google 仍可能要求登入或同意權限。

續接各服務及選定的檔案來源，不合併或切換其他來源的帳號。郵件篩選、檔案瀏覽位置及既有快取保留；取消、視窗受阻、拒絕授權或回傳不同帳號時停止原更新並提供重試。授權期間更換來源、帳號、Client ID、資料世代或更新範圍時，不執行過期的操作。已手動解除連線的服務仍須明確連線。

G 按鈕仍可直接續接；背景輪詢、開啟側欄或恢復網路不會自行彈出授權視窗。更新開始後才收到 401 時，保留原資料，待下次主動點擊更新再續接，避免失去使用者點擊時機後開窗。

每個服務另外在目前瀏覽器保留不含憑證的授權到期紀錄，辨識已授權、到期與主動解除連線；紀錄綁定 Client ID、帳號與資料世代，不放進 JSON 或 Drive 備份。重新開啟瀏覽器後仍能提示到期，更換 ID、還原至新世代或首次使用其他裝置不會借用舊授權紀錄。

個別解除連線會停止該服務的本機讀取，其他服務保留。解除本機連線不撤銷 Google 端的應用程式授權；需要撤銷時使用設定中的應用存取權管理連結。更換 Client ID 會解除舊授權並停止 Drive 自動處理，須重新連線及啟用。

所有 Access Token 與授權狀態均不進 JSON／Drive 備份。完整備份可保存公開 Client ID 與部分帳號／服務設定，但在新瀏覽器還原後仍須授權。Gmail 的帳號、郵件預覽與標籤偏好只保存在目前瀏覽器。完整規則見 [備份與同步](backup-and-sync.md) 及 [資料儲存](data-storage.md)。

同來源包含相同協定、主機與連接埠。`localhost`、`127.0.0.1`、不同連接埠及正式站台各自保存本機資料；需要搬移時先匯出再匯入。

## 接著使用

- [Google Calendar 整合](google-calendar.md)：顯示活動、移轉任務與複製活動。
- [Gmail 郵件與任務](gmail-design.md)：搜尋、討論串與拖放建立任務。
- [備份、還原與遠端同步](backup-and-sync.md)：接續已有雲端資料，再設定自動保存。
