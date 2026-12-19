import { useEffect, useId, useRef, useState } from "react";
import { addColumn, addRow, removeColumn, removeRow, serializeTable, type TableModel } from "@colophon/core";
import { t } from "../lib/i18n";

interface Props {
  model: TableModel;
  onCancel: () => void;
  onSave: (model: TableModel) => void;
}

/**
 * 表格编辑器：只操作表格模型，保存时才写回 Markdown。
 * 学生不用碰 | 和 ---，也不会把表格写坏。
 */
export function TableEditor({ model, onCancel, onSave }: Props) {
  const [table, setTable] = useState<TableModel>(model);
  const [cell, setCell] = useState<{ row: number; column: number }>({ row: -1, column: 0 });
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = dialogRef.current;
    const focusables = () =>
      [
        ...(node?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ];
    (focusables()[0] ?? node)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        onCancelRef.current();
        return;
      }
      if (event.key === "Tab") {
        const list = focusables();
        if (list.length === 0) {
          event.preventDefault();
          node?.focus();
          return;
        }
        const first = list[0]!;
        const last = list[list.length - 1]!;
        if (!node?.contains(document.activeElement) || document.activeElement === node) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const setHeader = (column: number, value: string) => {
    const header = [...table.header];
    header[column] = value;
    setTable({ ...table, header });
  };

  const setCellValue = (row: number, column: number, value: string) => {
    const rows = table.rows.map((current, index) => {
      if (index !== row) return current;
      const next = [...current];
      next[column] = value;
      return next;
    });
    setTable({ ...table, rows });
  };

  const align = (column: number) => {
    const next = [...table.align];
    const order = ["none", "left", "center", "right"] as const;
    const current = order.indexOf(next[column] ?? "none");
    next[column] = order[(current + 1) % order.length]!;
    setTable({ ...table, align: next });
  };

  return (
    <div className="modal-backdrop" onClick={(event) => event.stopPropagation()}>
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id={titleId} style={{ margin: 0 }}>{t("table.title")}</h2>
          <span className="hint">{t("table.hint")}</span>
        </div>

        <div className="table-grid-wrap">
          <table className="table-grid">
            <thead>
              <tr>
                {table.header.map((value, column) => (
                  <th key={`h-${column}`} className={cell.column === column && cell.row === -1 ? "is-active" : ""}>
                    <input autoComplete="off" name="tableeditor-field-0"
                      value={value}
                      onChange={(event) => setHeader(column, event.target.value)}
                      onFocus={() => setCell({ row: -1, column })}
                      aria-label={`${t("table.header")} ${column + 1}`}
                    />
                    <button type="button" className="table-align" aria-label={t("table.align")} onClick={() => align(column)} title={t("table.align")}>
                      {table.align[column] === "center" ? "≡" : table.align[column] === "right" ? "⇥" : table.align[column] === "left" ? "⇤" : "—"}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={`r-${index}`}>
                  {row.map((value, column) => (
                    <td
                      key={`c-${index}-${column}`}
                      className={cell.row === index && cell.column === column ? "is-active" : ""}
                    >
                      <input autoComplete="off" name="tableeditor-field-1"
                        value={value}
                        onChange={(event) => setCellValue(index, column, event.target.value)}
                        onFocus={() => setCell({ row: index, column })}
                        aria-label={`${t("table.cell")} ${index + 1}-${column + 1}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-ops">
          <span className="hint">{t("table.column")}</span>
          <button type="button" className="btn btn-sm" onClick={() => setTable(addColumn(table, cell.column, "left"))}>
            {t("table.colLeft")}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setTable(addColumn(table, cell.column, "right"))}>
            {t("table.colRight")}
          </button>
          <button type="button" className="btn btn-sm" disabled={table.header.length <= 1} onClick={() => setTable(removeColumn(table, cell.column))}>
            {t("table.colDelete")}
          </button>
          <span className="table-ops-sep" />
          <span className="hint">{t("table.row")}</span>
          <button type="button" className="btn btn-sm" onClick={() => setTable(addRow(table, cell.row < 0 ? 0 : cell.row, "above"))}>
            {t("table.rowAbove")}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setTable(addRow(table, cell.row, "below"))}>
            {t("table.rowBelow")}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={cell.row < 0 || table.rows.length <= 1}
            onClick={() => setTable(removeRow(table, cell.row))}
          >
            {t("table.rowDelete")}
          </button>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn" onClick={onCancel}>
            {t("table.cancel")}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(table)}>
            {t("table.save")}
          </button>
        </div>

        <details className="table-source">
          <summary>{t("table.source")}</summary>
          <pre>{serializeTable(table)}</pre>
        </details>
      </div>
    </div>
  );
}
