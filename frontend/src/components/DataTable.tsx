import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Tip } from "./Tip";
import styles from "./DataTable.module.css";

export const PAGE_SIZE = 25;

/** Case-insensitive, anywhere in the text, across the given fields (R-TBL-2). */
export function matchesSearch(values: (string | null | undefined)[], query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return values.some((value) => value?.toLowerCase().includes(needle));
}

/** A table with a search box, sortable headings, 25 rows per page, an Add
 * button, and Edit and Delete on each row (R-TBL-1). Search and sorting
 * cover every row, not only the page on screen. */
export function DataTable<T>({
  data,
  columns,
  searchValues,
  searchLabel,
  noun,
  addLabel,
  onAdd,
  onEdit,
  onDelete,
  rowName,
  initialSort,
  toolbarExtra,
  filterKey,
  numericColumns = [],
}: {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- TanStack's column types are invariant in their value type, so mixed string and number columns need `any`, as TanStack's docs show; the user approved this.
  columns: ColumnDef<T, any>[];
  searchValues: (row: T) => (string | null | undefined)[];
  searchLabel: string;
  noun: string;
  addLabel: string;
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  rowName: (row: T) => string;
  initialSort: SortingState;
  toolbarExtra?: ReactNode;
  /** Changes when the page filters the rows itself (a status chip): the table then goes back to page 1. */
  filterKey?: string;
  /** Ids of the columns that hold numbers, which are right-aligned. */
  numericColumns?: string[];
}) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [query, setQuery] = useState("");
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: PAGE_SIZE });
  const toFirstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  // A new filter starts on page 1. A refetch after a save keeps the page.
  const [seenFilterKey, setSeenFilterKey] = useState(filterKey);
  if (seenFilterKey !== filterKey) {
    setSeenFilterKey(filterKey);
    toFirstPage();
  }
  // Callbacks are read through a ref, so the columns (and every row model built
  // from them) stay the same between renders even when the page passes new functions.
  const handlers = useRef({ onEdit, onDelete, rowName, searchValues });
  useEffect(() => {
    handlers.current = { onEdit, onDelete, rowName, searchValues };
  }, [onEdit, onDelete, rowName, searchValues]);
  const alignment = (columnId: string) =>
    columnId === "actions" ? styles.actions : numericColumns.includes(columnId) ? styles.num : undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- TanStack's column types are invariant in their value type, so mixed string and number columns need `any`, as TanStack's docs show; the user approved this.
  const allColumns = useMemo<ColumnDef<T, any>[]>(
    () => [
      ...columns,
      {
        id: "actions",
        header: () => <span className="visually-hidden">Actions</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <div className={styles.actionsInner}>
            <Tip label="Edit">
              <button
                type="button"
                className="icon-btn"
                aria-label={`Edit ${handlers.current.rowName(row.original)}`}
                onClick={() => handlers.current.onEdit(row.original)}
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            </Tip>
            <Tip label="Delete">
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Delete ${handlers.current.rowName(row.original)}`}
                onClick={() => handlers.current.onDelete(row.original)}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </Tip>
          </div>
        ),
      },
    ],
    [columns],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table can't be optimised by the React Compiler, which this app doesn't use; the user approved this.
  const table = useReactTable({
    data,
    columns: allColumns,
    state: { sorting, globalFilter: query, pagination },
    onSortingChange: (updater) => {
      setSorting(updater);
      toFirstPage();
    },
    onPaginationChange: setPagination,
    onGlobalFilterChange: setQuery,
    globalFilterFn: (row, _columnId, filter: string) =>
      matchesSearch(handlers.current.searchValues(row.original), filter),
    getColumnCanGlobalFilter: () => true,
    enableSortingRemoval: false,
    sortDescFirst: false,
    // Off, so new data (a refetch after any save) doesn't jump back to page 1.
    // Search, sorting and filterKey go to page 1 themselves.
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  // If rows were removed and this page is now past the end, show the last page that has rows.
  const lastPageIndex = Math.max(0, table.getPageCount() - 1);
  if (pagination.pageIndex > lastPageIndex) setPagination((p) => ({ ...p, pageIndex: lastPageIndex }));

  const total = table.getFilteredRowModel().rows.length;
  const rows = table.getRowModel().rows;
  const first = total === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const last = Math.min(total, (pagination.pageIndex + 1) * pagination.pageSize);

  return (
    <section className={`panel ${styles.panel}`}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">{searchLabel}</span>
          <input
            type="search"
            placeholder={searchLabel}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              toFirstPage();
            }}
          />
        </label>
        {toolbarExtra && <div className={styles.extra}>{toolbarExtra}</div>}
        <button type="button" className={`btn btn-primary ${styles.add}`} onClick={onAdd}>
          <Plus size={16} aria-hidden="true" />
          {addLabel}
        </button>
      </div>

      {total === 0 ? (
        <div className={styles.empty}>
          {query ? (
            <>
              <p>
                No {noun} match '{query}'
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setQuery("");
                  toFirstPage();
                }}
              >
                Clear the search
              </button>
            </>
          ) : (
            <p>No {noun} yet</p>
          )}
        </div>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={alignment(header.column.id)}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                      >
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            className={styles.sortButton}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" ? (
                              <ArrowUp size={13} aria-hidden="true" />
                            ) : sorted === "desc" ? (
                              <ArrowDown size={13} aria-hidden="true" />
                            ) : (
                              <ArrowUpDown size={13} aria-hidden="true" opacity={0.4} />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => {
                    return (
                      <td key={cell.id} className={alignment(cell.column.id)}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.footer}>
        <span>
          Showing {first}–{last} of {total}
        </span>
        <div className={styles.pager}>
          <button
            type="button"
            className="btn"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </button>
          <span>
            Page {pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
          </span>
          <button type="button" className="btn" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
