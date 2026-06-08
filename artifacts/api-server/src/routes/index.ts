import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import projectsRouter from "./projects";
import epicsRouter from "./epics";
import sprintsRouter from "./sprints";
import issuesRouter from "./issues";
import worklogsRouter from "./worklogs";
import commentsRouter from "./comments";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(projectsRouter);
router.use(epicsRouter);
router.use(sprintsRouter);
router.use(issuesRouter);
router.use(worklogsRouter);
router.use(commentsRouter);
router.use(dashboardRouter);

export default router;
