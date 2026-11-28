"use client";

import type { ReactNode } from "react";

export type TableAlign = "left" | "right";
export type TableSortDir = "asc" | "desc";

export interface TableColumn {
  key: string;
  label: string;
  align?: TableAlign;
  sortable?: boolean;
}

export interface TableProps<T> {
  caption?: string;
  columns: TableColumn[];
  rows: T[];
  renderCell: (row: T, key: string) => ReactNode;
  rowKey: (row: T) => string;
  sortKey?: string;
  sortDir?: TableSortDir;
  onSort?: (key: string) => void;
  dense?: boolean;
}

export function Table<T>({
  caption,
  columns,
  rows,
  renderCell,
  rowKey,
  sortKey,
  sortDir = "asc",
  onSort,
  dense = false,
}: TableProps<T>) {
  const tableClass = ["ui-table", dense ? "ui-table--dense" : null].filter(Boolean).join(" ");

  return (
    <div className="ui-table-wrap">
      <table className={tableClass}>
        {caption ? <caption className="ui-table__caption">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sortKey === column.key;
              const ariaSort = active ? (sortDir === "desc" ? "descending" : "ascending") : "none";
              const innerClass = [
                "ui-table__head-inner",
                column.align === "right" ? "ui-table__head-inner--right" : null,
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={column.sortable ? ariaSort : undefined}
                >
                  <span className={innerClass}>
                    {column.sortable && onSort ? (
                      <button
                        type="button"
                        className="ui-table__sort"
                        onClick={() => onSort(column.key)}
                      >
                        {column.label}
                        <span className="ui-table__sort-mark" aria-hidden="true">
                          {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                        </span>
                      </button>
                    ) : (
                      <span>{column.label}</span>
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={
                    column.align === "right" ? "ui-table__cell ui-table__cell--num" : "ui-table__cell"
                  }
                >
                  {renderCell(row, column.key)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
