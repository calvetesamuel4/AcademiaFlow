import { Router } from 'express';
import * as c from '../controllers/rulesController.js';
import { authenticateUser, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticateUser, requireRole('operador'));

router.get('/', h(c.getAll));
router.post('/restore-defaults', h(c.restoreDefaults));

router.put('/school', validate(c.schoolSchema), h(c.updateSchool));
router.put('/validation/:key', validate(c.validationRuleSchema), h(c.updateValidationRule));

router.put('/grades/:grade', validate(c.gradeRuleSchema), h(c.upsertGradeRule));
router.put('/grade-hours/:grade', validate(c.gradeHoursSchema), h(c.replaceGradeHours));

router.put('/courses/:courseId', validate(c.courseRuleSchema), h(c.upsertCourseRule));
router.delete('/courses/:courseId', h(c.deleteCourseRule));
router.post('/assignments', validate(c.assignmentSchema), h(c.createAssignment));
router.delete('/assignments/:id', h(c.deleteAssignment));

router.put('/subjects/:subjectId', validate(c.subjectRuleSchema), h(c.upsertSubjectRule));

router.get('/availability/:teacherId', h(c.getAvailability));
router.put('/availability/:teacherId', validate(c.availabilitySchema), h(c.replaceAvailability));

router.post('/breaks', validate(c.breakSchema), h(c.createBreak));
router.put('/breaks/:id', validate(c.breakSchema), h(c.updateBreak));
router.delete('/breaks/:id', h(c.deleteBreak));

router.post('/exceptions', validate(c.scheduleExceptionSchema), h(c.createScheduleException));
router.put('/exceptions/:id', validate(c.scheduleExceptionSchema), h(c.updateScheduleException));
router.delete('/exceptions/:id', h(c.deleteScheduleException));

router.post('/rule-exceptions', validate(c.ruleExceptionSchema), h(c.createRuleException));
router.patch('/rule-exceptions/:id', h(c.toggleRuleException));
router.delete('/rule-exceptions/:id', h(c.deleteRuleException));

export default router;
