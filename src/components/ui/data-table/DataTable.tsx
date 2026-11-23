import React, { useCallback, useEffect, useState } from "react";
import type { DataTableProps } from "./datatable.types.tsx";
import TablePagination from "./components/TablePagination.tsx";
import { useApi } from "../../../services/api/useApi.ts";

const DataTable = ({
  rowKey,
  tableUrlConfig,
  refreshKey,
  customCells,
  onTotalItemsChange,
  onRowClick,
}: DataTableProps) => {
  const { pageName, payloadParams } = tableUrlConfig;

  const baseUrl = `${pageName}/table`;
  const { GET } = useApi();

  const [tableData, setTableData] = useState({
    headers: [],
    items: [],
    pagination: {
      page: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 0,
    },
    isdownload: false,
  });

  const { headers, items, pagination } = tableData;
  const [selectedRows, setSelectedRows] = useState<string[]>([]);


  const fetchTableData = useCallback(async (page: number) => {
    try {
      const params = new URLSearchParams(payloadParams || "");

      params.set("page", String(page));
      params.set("pageSize", String(pagination.pageSize || 10));

      const queryString = params.toString();

      const resData = await GET(`${baseUrl}?${queryString}`);

      if (!resData?.status) {
        console.error(resData?.statusMessage);
        return;
      }

      const responseData = resData.data;
      onTotalItemsChange?.(Number(responseData.pagination?.totalItems ?? 0));
      setTableData({
        ...responseData,
        headers: responseData.headers ?? [],
      });
      setSelectedRows([]);
    } catch (error) {
      console.error("Failed to fetch table data:", error);
    }
  }, [baseUrl, GET, onTotalItemsChange, pagination.pageSize, payloadParams]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTableData(pagination.page);
  }, [fetchTableData, pagination.page, refreshKey]);



  const handleSelectRow = (id: string) => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id],
    );
  };

  const handleSelectAll = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      setSelectedRows(items.map((item) => item[rowKey]));
    } else {
      setSelectedRows([]);
    }
  };

  const handlePageChange = (page: number) => {
    console.log(page , "page")
    setTableData((prev) => ({
      ...prev,
      pagination: {
        ...prev.pagination,
        page,
      },
    }));
  };

  const getCustomCell = (fieldName: string) => {
    return customCells?.find((cell) => cell?.fieldName === fieldName);
  };

  return (
    <div className="h-full min-h-0 flex flex-col bg-app-surface p-3 rounded-md custom-scrollbar">
      <div className="custom-scrollbar flex-1 min-h-0 overflow-auto border rounded-t-sm border-app-border overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-app-surface  shadow-sm">
            <tr className="h-12 border-b border-app-border">
              {tableData.headers.map((header) => (
                <th
                  key={header.key}
                  className={`px-4 py-3 text-left text-sm font-medium ${
                    header.key === "select"
                      ? "w-[50px] min-w-[50px] max-w-[50px]"
                      : "min-w-[220px]"
                  }`}
                >
                  {header.key === "select" ? (
                    <input
                      className="w-4 h-4 rounded-none outline-none checked:bg-app-primary-50"
                      type="checkbox"
                      checked={
                        items.length > 0 && selectedRows.length === items.length
                      }
                      onChange={handleSelectAll}
                    />
                  ) : (
                    header.label
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {items.length > 0 ? (
              items?.map((item) => (
                <tr
                  key={item[rowKey]}
                  onClick={() => onRowClick?.(item)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      onRowClick?.(item)
                    }
                  }}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={`group border-b border-app-border hover:bg-app-bg ${onRowClick ? "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-primary-500" : ""}`}
                >
                  {headers.map((header) => (
                    <td
                      key={header.key}
                      className="px-4 py-3 text-sm  text-app-text"
                    >
                      {header.key === "select" ? (
                        <input
                          className="w-4 h-4 rounded-none outline-none checked:bg-app-primary-50"
                          type="checkbox"
                          checked={selectedRows.includes(item[rowKey])}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() => handleSelectRow(item[rowKey])}
                        />
                      ) : getCustomCell(header.key) ? (
                        getCustomCell(header.key)!.cell(item[header.key], item)
                      ) : (
                        (item[header?.key] ?? "")
                      )}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={Math.max(headers.length, 1)}
                  className="px-4 py-10 text-center align-middle text-sm text-app-text-muted"
                >
                  No Data to Display
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <TablePagination
        pagination={pagination}
        onPageChange={handlePageChange}
      />
    </div>
  );
};

export default DataTable;
