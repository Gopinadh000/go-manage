import React, { useState } from "react";
import DataTable from "../../../../../components/ui/data-table/DataTable";
import { EditOutlined } from "@mui/icons-material";
import { DeleteOutlineOutlined } from "@mui/icons-material";
import { useGraphQL } from "../../../../../services/api/useGrapghQL";
import { DELETE_PROJECT_MUTATION } from "../../../../../graphql/mutations/project.mutations";
import { Link } from "react-router-dom";
import UpdateProjectModal from "../update-project/UpdateProjectModal";
import { getProjectIcon } from "../../project-icons";

type ProjectRow = Record<string, unknown>;

interface ProjectsDataTableProps {
  refreshKey: string;
  reloadTable: () => void;
  onTotalItemsChange: (totalItems: number) => void;
}

const getText = (row: ProjectRow, ...keys: string[]) => {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" || typeof value === "number") {
      return String(value);
    }
  }
  return "";
};

const ProjectTaskLink = ({ value, row }: { value: unknown; row: ProjectRow }) => {
  const projectId = getText(row, "projectid", "id");
  const projectName = getText(row, "projectName", "projectname", "name") || String(value ?? "Project");
  const projectDescription = getText(row, "description", "projectDescription", "projectdescription");

  return (
    <Link
      to={`/projects/${encodeURIComponent(projectId)}/tasks`}
      state={{
        projectName,
        projectDescription,
        projectIcon: getText(row, "projectIcon", "project_icon"),
      }}
      className="cursor-pointer text-app-primary-900 hover:underline"
    >
      {String(value ?? "")}
    </Link>
  );
};

const ProjectNameCell = ({ value, row }: { value: unknown; row: ProjectRow }) => {
  const icon = getProjectIcon(getText(row, "projectIcon", "project_icon"));
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <img src={icon.src} alt="" className="h-7 w-7 shrink-0" />
      <ProjectTaskLink value={value} row={row} />
    </div>
  );
};

const ProjectsDataTable = ({
  refreshKey,
  reloadTable,
  onTotalItemsChange,
}: ProjectsDataTableProps) => {
  const { execute } = useGraphQL();
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);

  const handleEdit = (row: ProjectRow) => {
    const projectId = getText(row, "projectPublicId", "projectpublicid");
    if (!projectId) {
      console.error("Cannot edit project: project public ID is missing.");
      return;
    }

    setEditingProjectId(projectId);
  };

  const handleDelete =  async (row: ProjectRow) => {

    try{
      const projectid = row.projectid
      const result = await execute(DELETE_PROJECT_MUTATION , {id : projectid });
      const resData = result.deleteProject.status 
      if(!resData){
        console.info(resData.statusMessage)
      }
        console.info(resData.statusMessage)
        reloadTable()
    }catch(error){
      console.error("Delete Project Failed", error)
    }
  };

  return (
    <div className="flex h-full flex-col bg-app-bg">
      <DataTable
        tableUrlConfig={{ pageName: "/projects" }}
        rowKey="projectid"
        refreshKey={refreshKey}
        onTotalItemsChange={onTotalItemsChange}
        customCells={[
          {
            fieldName: "projectkey",
            cell: (value: unknown, row: ProjectRow) => <ProjectTaskLink value={value} row={row} />,
          },
          {
            fieldName: "projectName",
            cell: (value: unknown, row: ProjectRow) => <ProjectNameCell value={value} row={row} />,
          },
          {
            fieldName: "projectOwner",
            cell: (value: unknown, row: ProjectRow) => {
              const owner = typeof value === "object" && value !== null && "label" in value
                ? String(value.label ?? "")
                : "";
              return (
                <div key={getText(row, "projectid")}>
                  <span>{owner}</span>
                </div>
              );
            },
          },
          {
            fieldName : "action",
            cell : (_value: unknown, row: ProjectRow) => {
              return (
                <div className="flex items-center gap-1 group-hover:opacity-100 ">
                               <button
                                 type="button"
                                 title="Edit project"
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
                                 title="Delete project"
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
              )
            }
          }
        ]}
      />
      <UpdateProjectModal
        open={editingProjectId !== null}
        projectId={editingProjectId}
        onClose={() => setEditingProjectId(null)}
        refreshTable={reloadTable}
      />
    </div>
  );
};

export default ProjectsDataTable;
