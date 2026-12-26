import { Button } from "./ui/index.js";

const reasons = {
  type: ["不是 CSV 檔案", "請先另存成 CSV 再匯入。"],
  read: ["無法讀取", "請確認檔案沒有被移動、刪除或損毀，再重新選擇。"],
};

// Shown after an import in which some files could not be used.
//   added — how many files of this batch were imported
//   kept  — how many files were already in the workspace
export default function ImportFailures({ added, failed, kept, retry, close }) {
  return (
    <div className="stack">
      {Object.entries(reasons).map(([reason, [label, advice]]) => {
        const names = failed.filter((f) => f.reason === reason).map((f) => f.name);
        return (
          names.length > 0 && (
            <div className="note warn break" role="alert" key={reason}>
              <b>{label}</b>
              {names.map((name, i) => (
                <div key={i}>{name}</div>
              ))}
              {advice}
            </div>
          )
        );
      })}
      {added > 0 ? (
        <p>其他 {added} 份檔案已匯入。</p>
      ) : (
        kept > 0 && <p>工作台原有的檔案和設定都還在。</p>
      )}
      <Button variant="primary" full onClick={retry}>
        重新選擇檔案
      </Button>
      <Button full onClick={close}>
        {added > 0 ? "先用已匯入的檔案" : "關閉"}
      </Button>
    </div>
  );
}
