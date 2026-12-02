import express from 'express';
import {
  addProjectMember,
  projectsDataTable,
  getAllProjectMembers,
  getProjectDetails,
  getProjectMembers,
  getProjectStatuses,
  removeProjectMember,
  updateProjectOwner,
  updateProjectStatuses,
} from '../../controllers/projects.controller.js';

const router = express.Router();

router.get('/table', projectsDataTable);
router.get('/members', getAllProjectMembers);
router.get('/:projectId/members', getProjectMembers);
router.post('/:projectId/members', addProjectMember);
router.delete('/:projectId/members/:userId', removeProjectMember);
router.put('/:projectId/owner', updateProjectOwner);
router.get('/:projectId/statuses', getProjectStatuses);
router.put('/:projectId/statuses', updateProjectStatuses);
router.get('/:projectId', getProjectDetails);
export default router;
