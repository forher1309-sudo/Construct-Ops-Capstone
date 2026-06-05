import { useMemo } from "react";
import type { SheetRow } from "@/lib/sheets";

export function DataTable({
  rows,
  columns,
  empty = "No data",
  renderCell,
  onEdit,
  showActions = false,
}: {
  rows: SheetRow[];
  columns?: string[];
  empty?: string;
  renderCell?: (row: SheetRow, col: string) => React.ReactNode;
  onEdit?: (row: SheetRow) => void;
  showActions?: boolean;
}) {
  const cols = useMemo(() => {
    if (columns && columns.length) return columns;
    return rows[0] ? Object.keys(rows[0]) : [];
  }, [rows, columns]);

  if (!rows.length) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-primary text-primary-foreground">
            <tr>
              {cols.map((c) => (
                <th
                  key={c}
                  className="px-4 py-3 text-left font-semibold whitespace-nowrap"
                >
                  {c}
                </th>
              ))}

              {showActions && (
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t">
                {cols.map((c) => (
                  <td key={c} className="px-4 py-3 whitespace-nowrap">
                    {renderCell ? renderCell(row, c) : (row[c] ?? "")}
                  </td>
                ))}

                {showActions && (
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onEdit?.(row)}
                      className="bg-blue-500 text-white px-3 py-1 rounded text-xs hover:bg-blue-600"
                    >
                      Edit
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
