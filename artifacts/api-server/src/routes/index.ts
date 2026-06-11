import { Router, type IRouter } from "express";
import healthRouter from "./health";
import uploadRouter from "./upload";
import filesRouter from "./files";

const router: IRouter = Router();

router.use(healthRouter);
router.use(uploadRouter);
router.use(filesRouter);

export default router;
