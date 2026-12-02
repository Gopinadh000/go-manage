import express from 'express';
import {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  deleteTask,
  tasksDataTable,
  getTaskComments,
  addTaskComment,
  getTaskHistory,
} from '../../controllers/tasks.controller.js';

const router = express.Router();
router.get('/table', tasksDataTable);

router.post('/', createTask);
router.get('/:id/comments', getTaskComments);
router.post('/:id/comments', addTaskComment);
router.get('/:id/history', getTaskHistory);
router.get('/', getAllTasks);
router.get('/:id', getTaskById);
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

export default router;
