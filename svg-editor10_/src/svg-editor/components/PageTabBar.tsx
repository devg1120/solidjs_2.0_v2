import { createSignal, For, Show } from "solid-js"
import type { EditorPage, EditorTheme } from "../types"
import { getInputStyle, getToolBtnStyle } from "../styles"

export interface PageTabBarProps {
 theme: EditorTheme
 darkMode: boolean
 pages: EditorPage[]
 activePageId: string
 onSelectPage: (pageId: string) => void
 onAddPage: () => void
 onDuplicatePage: (pageId: string) => void
 onRenamePage: (pageId: string, newName: string) => void
 onMovePage: (pageId: string, direction: "left" | "right") => void
 onRemovePage: (pageId: string) => void
}

export default function PageTabBar(props: PageTabBarProps) {
 const [renamingId, setRenamingId] = createSignal<string | null>(null)
 const [draftName, setDraftName] = createSignal<string>("")

 const activeIndex = () =>
  props.pages.findIndex((p) => p.id === props.activePageId)

 const startRename = (page: EditorPage) => {
  setRenamingId(page.id)
  setDraftName(page.name)
 }

 const commitRename = () => {
  const id = renamingId()
  if (!id) return
  const trimmed = draftName().trim()
  if (trimmed) {
   props.onRenamePage(id, trimmed)
  }
  setRenamingId(null)
 }

 const smallBtn = (disabled = false) => ({
  ...getToolBtnStyle(props.theme, false, disabled),
  padding: "3px 8px",
  "font-size": "11px",
 })

 return (
  <div
   style={{
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    gap: "8px",
    padding: "5px 12px",
    "background-color": props.theme.surfaceAlt,
    "border-top": `1px solid ${props.theme.border}`,
    "overflow-x": "auto",
    "flex-shrink": 0,
   }}
  >
   {/* 左側：ページタブ一覧 ＋ 新規追加ボタン */}
   <div
    style={{
     display: "flex",
     "align-items": "center",
     gap: "5px",
     "overflow-x": "auto",
    }}
   >
    <For each={props.pages}>
     {(page) => {
      const isActive = () => page.id === props.activePageId
      const isRenaming = () => renamingId() === page.id
      return (
       <div
        onClick={() => {
         if (!isRenaming()) {
          props.onSelectPage(page.id)
         }
        }}
        onDblClick={() => startRename(page)}
        title="クリックで切替 / ダブルクリックでページ名変更"
        style={{
         display: "inline-flex",
         "align-items": "center",
         gap: "6px",
         padding: "4px 10px",
         "border-radius": "6px",
         "font-size": "12px",
         "font-weight": isActive() ? "700" : "500",
         cursor: "pointer",
         "white-space": "nowrap",
         border: isActive()
          ? `1px solid ${props.theme.activeBorder}`
          : `1px solid ${props.theme.border}`,
         "background-color": isActive()
          ? props.theme.activeBg
          : props.theme.surface,
         color: isActive() ? props.theme.activeText : props.theme.text,
         transition: "all 0.12s ease",
        }}
       >
        <Show
         when={isRenaming()}
         fallback={
          <>
           <span>{page.name}</span>
           <span
            style={{
             "font-size": "10px",
             color: props.theme.textMuted,
            }}
           >
            (
            {page.pageSizeMode === "unbounded"
             ? "フリー"
             : `${page.canvasWidth}×${page.canvasHeight}`}
            )
           </span>
          </>
         }
        >
         <input
          type="text"
          autofocus
          value={draftName()}
          onClick={(e) => e.stopPropagation()}
          onInput={(e) => setDraftName(e.currentTarget.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
           if (e.key === "Enter") {
            e.preventDefault()
            commitRename()
           } else if (e.key === "Escape") {
            e.preventDefault()
            setRenamingId(null)
           }
          }}
          style={{
           ...getInputStyle(props.theme),
           width: "110px",
           padding: "2px 6px",
           "font-size": "11px",
          }}
         />
        </Show>
       </div>
      )
     }}
    </For>

    <button
     type="button"
     onClick={props.onAddPage}
     title="新しいページを追加"
     style={{
      ...smallBtn(false),
      "font-weight": "700",
     }}
    >
     ＋ ページ追加
    </button>
   </div>

   {/* 右側：選択中ページの操作ボタン */}
   <div
    style={{
     display: "flex",
     "align-items": "center",
     gap: "4px",
     "flex-shrink": 0,
    }}
   >
    <button
     type="button"
     style={smallBtn(activeIndex() <= 0)}
     disabled={activeIndex() <= 0}
     onClick={() => props.onMovePage(props.activePageId, "left")}
     title="ページを左へ移動"
    >
     ◀
    </button>
    <button
     type="button"
     style={smallBtn(
      activeIndex() === -1 || activeIndex() >= props.pages.length - 1,
     )}
     disabled={activeIndex() === -1 || activeIndex() >= props.pages.length - 1}
     onClick={() => props.onMovePage(props.activePageId, "right")}
     title="ページを右へ移動"
    >
     ▶
    </button>
    <button
     type="button"
     style={smallBtn(false)}
     onClick={() => props.onDuplicatePage(props.activePageId)}
     title="現在のページを複製"
    >
     複製
    </button>
    <button
     type="button"
     disabled={props.pages.length <= 1}
     onClick={() => props.onRemovePage(props.activePageId)}
     title="現在のページを削除"
     style={{
      ...smallBtn(props.pages.length <= 1),
      color: props.pages.length > 1 ? "#ef4444" : props.theme.textSubtle,
     }}
    >
     ページ削除
    </button>
   </div>
  </div>
 )
}
