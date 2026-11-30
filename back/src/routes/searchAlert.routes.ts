import { Router } from "express";
import { searchAlertController } from "../controllers/searchAlert.controller";
import { authenticate } from "../middlewares/authenticate";

/**
 * `/api/alerts` — saved searches of the signed-in customer (e-mail when a
 * matching listing is published).
 *
 *   GET    /       my alerts
 *   POST   /       create one   body: listing-page filters + locale
 *   DELETE /:id    delete one
 */
export const searchAlertRouter = Router();

searchAlertRouter.use(authenticate);

searchAlertRouter.get("/", searchAlertController.list);
searchAlertRouter.post("/", searchAlertController.create);
searchAlertRouter.delete("/:id", searchAlertController.remove);
