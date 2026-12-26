import { lazy, Suspense, useMemo, useState, useEffect } from "react";
import { ArrowRight, Download, Info } from "lucide-react";
import "./styles/tokens.css";
import "./styles/workspace.css";
import "./styles/advanced.css";
import "./styles/home.css";
import { useSharedWorker } from "./hooks/useSharedWorker.js";
import { useCsvFiles } from "./hooks/useCsvFiles.js";
import { useJoinConfig } from "./hooks/useJoinConfig.js";
import { useMerge } from "./hooks/useMerge.js";
import { useDataQuality } from "./hooks/useDataQuality.js";
import { useCollections } from "./hooks/useCollections.js";
import { useCollectionSidebar } from "./hooks/useCollectionSidebar.js";
import { useColumnSelection } from "./hooks/useColumnSelection.js";
import { useOutputColumns } from "./hooks/useOutputColumns.js";
import { useLeaveWarning } from "./hooks/useLeaveWarning.js";
import { useRoute, go } from "./hooks/useRoute.js";
import { analysisHeaders } from "./utils/workspace.js";
import { sampleFiles } from "./utils/sampleFiles.js";
import { tasks, Brand, Toolbar } from "./components/Toolbar.jsx";
import HomePage from "./components/HomePage.jsx";
import ImportScreen from "./components/ImportScreen.jsx";
import {
  Panel,
  Modal,
  ColumnsPanel,
  JoinPanel,
  MatchNote,
  QualityPanel,
  matchState,
} from "./components/WorkspacePanels.jsx";
import ImportFailures from "./components/ImportFailures.jsx";
import WorkspaceSheet from "./components/WorkspaceSheet.jsx";
import { Button } from "./components/ui/index.js";
import CollectionsSidebar from "./components/CollectionsSidebar.jsx";
import ColumnSelectionSidebar from "./components/ColumnSelectionSidebar.jsx";

const Batch = lazy(() => import("./components/StepOutput.jsx"));
const Report = lazy(() => import("./components/StepDataQuality.jsx"));
const Explore = lazy(() => import("./components/ExploreMode.jsx"));
const breakpoint = "(max-width:800px)";
const modalTitles = {
  help: "使用說明",
  batch: "批次編輯",
  report: "資料品質",
  selection: "選取與套用集合",
  sets: "管理欄位集合",
  remove: "移除來源檔案",
  download: "確認下載範圍",
  blocked: "還不能下載",
  confirm: "下載前確認配對結果",
  nomatch: "沒有配對到資料",
  failed: "有檔案沒有匯入",
};

export default function CsvMergeWorkbench({ storage }) {
  const [mobile, setMobile] = useState(() => matchMedia(breakpoint).matches);
  useEffect(() => {
    const mq = matchMedia(breakpoint);
    const update = () => setMobile(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const page = useRoute();
  const [task, setTask] = useState("join");
  const [panel, setPanel] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [activeId, setActive] = useState(null);
  const [selectionId, setSelectionId] = useState(null);
  const [column, setColumn] = useState(null); // null: Explore picks one worth a chart
  const [sample, setSample] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const request = useSharedWorker();
  const csv = useCsvFiles(request);
  const { files, baseFile, others, fileInputRef, uploadStatus, loadingFiles } = csv;
  useLeaveWarning(files.length > 0 && !sample); // sample data is one click away
  const join = useJoinConfig(request, baseFile, others);
  const sets = useCollections(storage);
  const sidebar = useCollectionSidebar({ files, ...sets });
  const selection = useColumnSelection(files, sets.collections);
  const output = useOutputColumns(files, selection.selections, join.keyPairs);
  const hasColumns = output.outputCols.length > 0;
  const merge = useMerge(
    request,
    join.ready && hasColumns,
    baseFile,
    others,
    output.outputCols,
    join.joinConfig,
    join.joinType,
  );
  const { merged, mergePending, mergeError, exporting, exportCsv } = merge;
  const source = files.find((f) => f.id === activeId) || null;
  const { qualityData, qualityPending, qualityError } = useDataQuality(
    request,
    panel === "quality" || dialog === "report",
    source || merged,
  );
  const analysis = useMemo(
    () =>
      merged
        ? [
            ...files,
            {
              id: "result:" + merged.mergeId,
              name: "輸出結果",
              headers: analysisHeaders(merged.columns),
              rowCount: merged.total,
            },
          ]
        : files,
    [files, merged],
  );
  const target = source || analysis[files.length] || files[0];
  const status = !hasColumns
    ? "請到「整理欄位」選取至少一欄。"
    : join.suggesting
      ? "正在尋找比對欄位…"
      : !join.ready
        ? "請到「合併 CSV」指定比對欄位。"
        : mergePending
          ? "正在更新預覽…"
          : mergeError
            ? "合併失敗，請檢查比對設定。"
            : null;
  const close = () => setDialog(null);
  const pick = () => {
    if (!loadingFiles) fileInputRef.current.click();
  };
  function choose(id, index = null) {
    setColumn(index);
    setPanel(id);
    if (id === "join" || id === "columns") setActive(null);
    else if (!source && !merged) setActive(files[0]?.id);
  }
  function enter(next, tool = task) {
    setActive(tool === "explore" || tool === "quality" ? next[0].id : null);
    setPanel(tool === "join" && next.length === 1 ? null : tool);
    setColumn(null);
  }
  // From the home page: a named tool opens on it, otherwise the workbench is as it was left.
  function open(tool) {
    if (tool) {
      setTask(tool);
      if (files.length) enter(files, tool);
    }
    go("app");
  }
  async function upload(list, demo = false, tool = task) {
    if (loadingFiles || !list.length) return;
    const { added, failed } = await csv.handleUpload(list);
    if (failed.length) {
      setImportResult({ added: added.length, failed, kept: files.length });
      setDialog("failed");
    }
    if (!added.length) return;
    setSample(demo);
    if (files.length) choose("join");
    else enter(added, tool);
  }
  async function trySample(tool = task) {
    setTask(tool);
    await upload(sampleFiles(), true, tool);
    go("app");
  }
  function download() {
    if (!hasColumns || !join.ready) return setDialog("blocked");
    if (!join.confirmed) return setDialog("confirm");
    if (source) return setDialog("download");
    exportCsv();
  }
  function remove() {
    csv.removeFile(source.id);
    setActive(null);
    setPanel(null);
    close();
    if (files.length === 1) setSample(false);
  }
  const inspect = (i) => choose("explore", i);
  const toolbar = <Toolbar active={panel} choose={choose} />;
  const done = () => setPanel(null);
  // secondary files with no matching row at all: their columns would be blank
  const unmatched = others.filter(
    (f) => matchState(merged?.matchCounts[f.id], baseFile?.rowCount) === "none",
  );
  function approve() {
    join.confirm();
    close();
    done();
  }
  const joinAction =
    files.length === 1 ? (
      <Button variant="primary" full onClick={pick}>
        加入第二份檔案
      </Button>
    ) : !hasColumns ? (
      <Button variant="primary" full onClick={() => choose("columns")}>
        選取輸出欄位
      </Button>
    ) : (
      <Button
        variant="primary"
        full
        disabled={!merged}
        onClick={() => (unmatched.length && !join.confirmed ? setDialog("nomatch") : approve())}
      >
        {join.confirmed ? "查看合併結果" : "確認比對設定"}
        <ArrowRight />
      </Button>
    );
  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        multiple
        hidden
        onChange={(e) => upload(e.target.files)}
      />
      {page === "home" ? (
        <HomePage files={files} open={open} trySample={() => trySample("join")} busy={loadingFiles} />
      ) : !files.length ? (
        <ImportScreen
          task={task}
          choose={setTask}
          upload={upload}
          pick={pick}
          trySample={() => trySample()}
          busy={loadingFiles}
          home={() => go("home")}
          help={() => setDialog("help")}
        />
      ) : (
        <main className="workspace">
          <header>
            <div className="row">
              <Brand home={() => go("home")} />
              <span className="sep" />
              <Button variant="bare" className="back" onClick={() => go("home")}>
                首頁
              </Button>
            </div>
            {!mobile && toolbar}
            <div className="row">
              <Button
                variant="bare"
                className="desktop"
                aria-label="使用說明"
                onClick={() => setDialog("help")}
              >
                <Info />
              </Button>
              <Button
                variant="primary"
                disabled={exporting || join.suggesting || mergePending || merged?.total === 0 || !!mergeError}
                onClick={download}
              >
                <Download />
                {exporting ? "匯出中…" : "下載 CSV"}
              </Button>
            </div>
          </header>
          <div className="board">
            <WorkspaceSheet
              {...{ files, merged, source, pick, inspect, sample, status, choose }}
              remove={() => setDialog("remove")}
              confirmed={join.confirmed}
              setSource={(f) => {
                setActive(f?.id);
                done();
              }}
            />
            {panel && (
              <Panel
                key={panel}
                mobile={mobile}
                close={done}
                title={tasks.find((t) => t.id === panel).label}
                action={panel === "join" ? joinAction : null}
              >
                {panel === "join" && <JoinPanel {...{ csv, join, merged }} />}
                {panel === "columns" && (
                  <ColumnsPanel {...{ files, selection, output }} advanced={setDialog} />
                )}
                {panel === "explore" && target && (
                  <Suspense fallback="載入中…">
                    <div className="wb analysis">
                      <Explore
                        key={target.id + ":" + column}
                        files={analysis}
                        request={request}
                        initialFileId={target.id}
                        initialColumn={target.headers[column] ?? null}
                      />
                    </div>
                  </Suspense>
                )}
                {panel === "quality" && (
                  <QualityPanel
                    error={qualityError}
                    report={qualityData}
                    source={source}
                    inspect={inspect}
                    details={() => (join.confirmed ? setDialog("report") : choose("join"))}
                    approved={join.confirmed}
                  />
                )}
              </Panel>
            )}
          </div>
          {mobile && toolbar}
        </main>
      )}
      {dialog && (
        <Modal key={dialog} title={modalTitles[dialog]} wide={["batch", "report"].includes(dialog)} close={close}>
          <Suspense fallback="載入中…">
            {dialog === "help" && (
              <div className="stack">
                <p>
                  選擇工具並匯入 CSV，支援 UTF-8 與 Big5
                  編碼。兩份以上的檔案會依欄位名稱與內容推薦比對欄位，下載前請確認配對結果。
                </p>
                <p>點擊表頭可探索分布。下載與複製使用完整輸出結果，畫面只預覽前 100 列。</p>
                <p>檔案只在瀏覽器內處理，重新整理會清除檔案，已儲存的欄位集合會保留。</p>
              </div>
            )}
            {dialog === "failed" && (
              <ImportFailures
                {...importResult}
                close={close}
                retry={() => {
                  close();
                  pick();
                }}
              />
            )}
            {dialog === "remove" && (
              <>
                <p className="break">移除「{source.name}」及其欄位設定？</p>
                <Button variant="primary" full onClick={remove}>
                  確認移除
                </Button>
              </>
            )}
            {dialog === "download" && (
              <>
                <p>
                  目前顯示來源檔，將下載輸出結果的 {merged?.total} 列、{merged?.columns.length} 欄。
                </p>
                <Button
                  variant="primary"
                  full
                  onClick={() => {
                    close();
                    exportCsv();
                  }}
                >
                  下載輸出結果
                </Button>
              </>
            )}
            {dialog === "blocked" && (
              <div className="stack">
                <p>
                  {hasColumns
                    ? "還沒選好比對欄位，無法合併這些檔案。"
                    : "還沒選取任何輸出欄位，下載的檔案會是空的。"}
                </p>
                <Button
                  variant="primary"
                  full
                  onClick={() => {
                    close();
                    choose(hasColumns ? "join" : "columns");
                  }}
                >
                  {hasColumns ? "選擇比對欄位" : "選取輸出欄位"}
                </Button>
              </div>
            )}
            {dialog === "confirm" && (
              <div className="stack">
                {others.map((f) => (
                  <MatchNote
                    key={f.id}
                    name={f.name}
                    count={merged?.matchCounts[f.id]}
                    rowCount={baseFile.rowCount}
                  />
                ))}
                <p>
                  將下載 {merged?.total} 列、{merged?.columns.length} 欄。
                </p>
                <Button
                  variant="primary"
                  full
                  disabled={!merged}
                  onClick={() => {
                    approve();
                    exportCsv();
                  }}
                >
                  {unmatched.length ? "仍要下載" : "確認並下載"}
                </Button>
                <Button
                  full
                  onClick={() => {
                    close();
                    choose("join");
                  }}
                >
                  修改比對設定
                </Button>
              </div>
            )}
            {dialog === "nomatch" && (
              <div className="stack">
                <p className="break">
                  主檔沒有任何一列對應到「{unmatched.map((f) => f.name).join("」、「")}
                  」，繼續的話，合併結果不會帶入相符的資料。
                </p>
                <Button variant="primary" full onClick={close}>
                  返回修改
                </Button>
                <Button full onClick={approve}>
                  仍要使用這個設定
                </Button>
              </div>
            )}
            {dialog === "batch" && (
              <div className="wb advanced">
                <Batch files={files} collections={sets.collections} {...output} />
              </div>
            )}
            {dialog === "report" && (
              <div className="wb advanced">
                <Report
                  {...merge}
                  {...{ files, baseFile, qualityData, qualityPending }}
                  exportCsv={download}
                />
              </div>
            )}
            {dialog === "selection" && (
              <>
                <Button variant="text" onClick={() => setDialog("sets")}>
                  管理欄位集合
                </Button>
                <div className="wb advanced">
                  <ColumnSelectionSidebar
                    files={files}
                    activeFileId={selectionId}
                    setActiveFileId={setSelectionId}
                    {...selection}
                    linkedColumns={output.linkedColumns}
                    collections={sets.collections}
                    openCreateFromFile={(...args) => {
                      sidebar.openCreateFromFile(...args);
                      setDialog("sets");
                    }}
                  />
                </div>
              </>
            )}
            {dialog === "sets" && (
              <>
                <Button variant="text" onClick={() => setDialog("selection")}>
                  返回欄位選取
                </Button>
                <div className="wb advanced">
                  <CollectionsSidebar files={files} {...sets} {...sidebar} />
                </div>
              </>
            )}
          </Suspense>
        </Modal>
      )}
      {uploadStatus && (
        <div className="loading" role="status">
          讀取中 {uploadStatus.index + 1} / {uploadStatus.count} · {uploadStatus.name} ·{" "}
          {Math.round(uploadStatus.progress * 100)}%
        </div>
      )}
    </>
  );
}
