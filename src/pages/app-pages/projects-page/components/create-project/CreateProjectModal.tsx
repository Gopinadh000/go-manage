import React, { useCallback, useEffect, useState } from "react";
import type { SelectChangeEvent } from "@mui/material/Select";
import { Popover } from "@mui/material";
import APPModal from "../../../../../components/ui/modal/Modal";
import Button from "../../../../../components/ui/button/Button";
import InputField from "../../../../../components/ui/inputs/input-field/InputField";
import Select from "../../../../../components/ui/inputs/select-field/SelectField";
import TextArea from "../../../../../components/ui/inputs/text-area/TextArea";
import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";
import { useApi } from "../../../../../services/api";
import { useGraphQL } from "../../../../../services/api/useGrapghQL";
import { CREATE_PROJECT_MUTATION } from "../../../../../graphql/mutations/project.mutations";
import {
  defaultProjectIcon,
  getProjectIcon,
  projectIcons,
} from "../../project-icons";
import type { SelectOption } from "../../../../../components/ui/inputs/select-field/select.types";

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
  refreshTable: () => void;
}

interface ProjectMembersResponse {
  status: boolean;
  data?: {
    members?: SelectOption[];
  };
}

const initialProjectData = () => ({
  projectName: "",
  projectKey: "",
  description: "",
  ownerId: "",
  isPrivate: false,
  icon: defaultProjectIcon.key,
});

const CreateProjectModal = ({ open, onClose, refreshTable }: CreateProjectModalProps) => {
  const {GET} =useApi<ProjectMembersResponse>()
  const {execute , loading } = useGraphQL();

  const [members, setMembers]=useState<SelectOption[]>([])
  const [projectData, setProjectData] = useState(initialProjectData);
  const [iconMenuAnchor, setIconMenuAnchor] = useState<HTMLElement | null>(null);
  const selectedProjectIcon = getProjectIcon(projectData.icon);

  const closeIconMenu = () => {
    setIconMenuAnchor(null);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
  const { name, value } = event.target;

  setProjectData((previous) => ({
    ...previous,
    [name]: value,
  }));
};

const handleMemberChange = (event: SelectChangeEvent) => {
  setProjectData((previous) => ({
    ...previous,
    ownerId: String(event.target.value),
  }))
}

  const handleSubmitProject = async () => {

    const payload = {
      name : projectData.projectName.trim(),
      key : projectData.projectKey.trim(),
      description : projectData.description.trim(),
      ownerId : projectData.ownerId,
      icon: projectData.icon,
    }

    const payloadInput = {
       input : {
         ...payload
       }
    }

    try{
      const responseData =  await execute(CREATE_PROJECT_MUTATION , payloadInput )
      refreshTable()
      onClose()
      setProjectData(initialProjectData())
      console.log("Created project:", responseData);
    }catch(error){
      console.error("Create project failed:", error);

    }
  };


  const getProjectMembers = useCallback(async () => {
    const resData = await GET('projects/members');
    setMembers(resData?.data?.members ?? [])
  }, [GET])

  useEffect(()=>{
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void getProjectMembers()
  }, [getProjectMembers])

  

  return (
    <div>
      <APPModal
        open={open}
        onClose={onClose}
        title="Create Project"
        modalType="center"
        size="l"
        footerComponent={
          <div className="flex gap-2 justify-end w-full mr-2">
            {" "}
            <Button
              size="sm"
              label="Cancel"
              startIcon={<CloseIcon />}
              onClick={onClose}
            />
            <Button
              size="sm"
              label="Save"
              startIcon={<SaveIcon />}
              onClick={handleSubmitProject}
              disabled={loading ? true :  false}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-end gap-4">
            <div className="flex min-w-0 flex-1 items-end gap-2">
              <button
                type="button"
                aria-label={`Project icon: ${selectedProjectIcon.label}`}
                aria-haspopup="dialog"
                aria-expanded={Boolean(iconMenuAnchor)}
                onClick={(event) =>
                  setIconMenuAnchor((current) =>
                    current ? null : event.currentTarget,
                  )
                }
                className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-app-border bg-app-surface-muted transition-colors hover:border-app-primary-500 hover:bg-app-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-primary-300"
              >
                <img
                  src={selectedProjectIcon.src}
                  alt=""
                  className="h-7 w-7"
                />
              </button>
              <Popover
                anchorEl={iconMenuAnchor}
                open={Boolean(iconMenuAnchor)}
                onClose={closeIconMenu}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                slotProps={{
                  paper: {
                    role: "dialog",
                    "aria-label": "Choose a project icon",
                    sx: {
                      mt: 0.75,
                      p: 0.75,
                      border: "1px solid var(--app-border)",
                      borderRadius: "10px",
                      backgroundColor: "var(--app-surface)",
                      boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
                    },
                  },
                }}
              >
                <div className="grid grid-cols-5 gap-1">
                  {projectIcons.map((icon) => (
                    <button
                      key={icon.key}
                      type="button"
                      aria-label={`Use ${icon.label} icon`}
                      aria-pressed={projectData.icon === icon.key}
                      onClick={() => {
                        setProjectData((previous) => ({
                          ...previous,
                          icon: icon.key,
                        }));
                        closeIconMenu();
                      }}
                      className={`flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-primary-300 ${
                        projectData.icon === icon.key
                          ? "border-app-primary-500 bg-app-primary-50"
                          : "border-transparent hover:border-app-border hover:bg-app-surface-muted"
                      }`}
                    >
                      <img src={icon.src} alt="" className="h-6 w-6" />
                    </button>
                  ))}
                </div>
              </Popover>
              <InputField
                type="text"
                label="Project Name"
                value={projectData.projectName}
                required
                placeholder="Enter Project name"
                onChange={handleInputChange}
                name="projectName"
              />
            </div>
            <div className="w-1/3">
              <InputField
                type="text"
                label="Project key"
                value={projectData.projectKey}
                placeholder="Ex : APP"
                required
                onChange={handleInputChange}
                name="projectKey"
              />
            </div>
          </div>
          <TextArea
            label="Description"
            placeholder="Enter Project Description"
            onChange={handleInputChange}
            value={projectData.description}
            name="description"
          />
          <Select
            label="Project Owner"
            name="projectOwner"
            placeholder="Select Project Owner"
            value={projectData.ownerId}
            options={members}
            onChange={handleMemberChange}
          />
        </div>
      </APPModal>
    </div>
  );
};

export default CreateProjectModal;
