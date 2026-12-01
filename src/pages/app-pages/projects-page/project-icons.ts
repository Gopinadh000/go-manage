import chart from '../../../assets/project-icons/chart.svg'
import cloud from '../../../assets/project-icons/cloud.svg'
import computer from '../../../assets/project-icons/computer.svg'
import construction from '../../../assets/project-icons/construction.svg'
import database from '../../../assets/project-icons/database.svg'
import design from '../../../assets/project-icons/design.svg'
import experiment from '../../../assets/project-icons/experiment.svg'
import folder from '../../../assets/project-icons/folder.svg'
import mobile from '../../../assets/project-icons/mobile.svg'
import person from '../../../assets/project-icons/person.svg'
import rocket from '../../../assets/project-icons/rocket.svg'
import settings from '../../../assets/project-icons/settings.svg'
import workspace from '../../../assets/project-icons/workspace.svg'

export const projectIcons = [
  { key: 'workspace', label: 'Workspace', src: workspace },
  { key: 'experiment', label: 'Experiment', src: experiment },
  { key: 'settings', label: 'Settings', src: settings },
  { key: 'computer', label: 'Computer', src: computer },
  { key: 'person', label: 'People', src: person },
  { key: 'construction', label: 'Construction', src: construction },
  { key: 'mobile', label: 'Mobile', src: mobile },
  { key: 'design', label: 'Design', src: design },
  { key: 'chart', label: 'Analytics', src: chart },
  { key: 'cloud', label: 'Cloud', src: cloud },
  { key: 'rocket', label: 'Launch', src: rocket },
  { key: 'database', label: 'Database', src: database },
  { key: 'folder', label: 'Folder', src: folder },
] as const

export const defaultProjectIcon = projectIcons[0]

export const getProjectIcon = (key?: string | null) =>
  projectIcons.find((icon) => icon.key === key) ?? defaultProjectIcon
