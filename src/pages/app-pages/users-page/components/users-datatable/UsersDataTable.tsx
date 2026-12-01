import DataTable from "../../../../../components/ui/data-table/DataTable";
import { EditOutlined } from "@mui/icons-material";
import { DeleteOutlineOutlined } from "@mui/icons-material";
import UserAvatar from "../UserAvatar";

const UsersDataTable = ({ reloadTable }: { reloadTable: number }) => {
  const handleEdit = (row: Record<string, unknown>) => {
    console.log("Edit user:", row);
  };

  const handleDelete = (row: Record<string, unknown>) => {
    console.log("Delete user:", row);
  };

  return (
    <div className="flex flex-col h-full bg-app-bg">
      <DataTable
        rowKey="userPublicId"
        refreshKey={String(reloadTable)}
        tableUrlConfig={{ pageName: "/users" }}
        customCells={[
          {
            fieldName: "fullName",
            cell: (_value: unknown, row: Record<string, unknown>) => {
              const firstName = typeof row.firstName === "string" ? row.firstName : "";
              const lastName = typeof row.lastName === "string" ? row.lastName : "";
              const profilePic = typeof row.profilePic === "string" ? row.profilePic : null;
              const fullName = [firstName, lastName].filter(Boolean).join(" ");

              return (
                <div className="flex min-w-[180px] items-center gap-3">
                  <UserAvatar
                    firstName={firstName}
                    lastName={lastName}
                    src={profilePic}
                    variant="rounded"
                    size="small"
                  />
                  <span className="font-medium text-app-text">{fullName}</span>
                </div>
              );
            },
          },
          {
            fieldName: "role",
            cell: (value: unknown) => {
              const label =
                typeof value === "object" &&
                value !== null &&
                "label" in value &&
                typeof value.label === "string"
                  ? value.label
                  : typeof value === "string"
                    ? value
                    : "";
              return <div>{label}</div>;
            },
          },
          {
            fieldName: "status",
            cell: (value: unknown) => {
              const status = typeof value === "string" ? value : "Unknown";
              const isActive = status.toLowerCase() === "active";
              return (
                <span
                  className={`
                    inline-flex
                    rounded-sm
                    px-2.5
                    py-1
                    text-xs
                    font-medium
                    ${
                      isActive
                        ? "bg-app-success-soft text-app-success"
                        : "bg-app-secondary-100 text-app-text-secondary"
                    }
                  `}
                >
                  {status}
                </span>
              );
            },
          },
          {
            fieldName: "action",
            cell: (_value: unknown, row: Record<string, unknown>) => (
              <div className="flex items-center gap-1 group-hover:opacity-100 ">
                <button
                  type="button"
                  title="Edit user"
                  onClick={() => handleEdit(row)}
                  className="
                    flex
                    h-8
                    w-8
                    items-center
                    justify-center
                    rounded-md
                    text-app-text-muted
                    transition-colors
                    hover:bg-app-primary-50
                    hover:text-app-primary-500
                    cursor-pointer
                  "
                >
                  <EditOutlined sx={{ fontSize: 18 }} />
                </button>

                {/* Delete */}
                <button
                  type="button"
                  title="Delete user"
                  onClick={() => handleDelete(row)}
                  className="
                    flex
                    h-8
                    w-8
                    items-center
                    justify-center
                    rounded-md
                    text-app-text-muted
                    hover:bg-app-error-soft
                    hover:text-app-error
                    opacity-0
                    transition-opacity
                    duration-150
                    group-hover:opacity-100
                  "
                >
                  <DeleteOutlineOutlined sx={{ fontSize: 18 }} />
                </button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};

export default UsersDataTable;
