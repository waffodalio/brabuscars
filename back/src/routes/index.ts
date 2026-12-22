import { Router } from "express";
import { healthRouter } from "./health.routes";
import { companyRouter } from "./company.routes";
import { authRouter } from "./auth.routes";
import { userRouter } from "./user.routes";
import { brandRouter } from "./brand.routes";
import { categoryRouter } from "./category.routes";
import { carModelRouter } from "./carModel.routes";
import { listingRouter } from "./listing.routes";
import { favoriteRouter } from "./favorite.routes";
import { contactRouter } from "./contact.routes";
import { analyticsRouter } from "./analytics.routes";
import { reservationRouter } from "./reservation.routes";
import { saleRouter } from "./sale.routes";
import { stockVehicleRouter } from "./stockVehicle.routes";
import { searchAlertRouter } from "./searchAlert.routes";
import { garageOnly } from "../middlewares/garageOnly";

/**
 * Root API router. Every resource router is mounted here; the whole tree is
 * mounted under `env.API_PREFIX` (default `/api`) by the Express app.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/company", companyRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/brands", brandRouter);
apiRouter.use("/categories", categoryRouter);
apiRouter.use("/car-models", carModelRouter);
apiRouter.use("/listings", listingRouter);
apiRouter.use("/favorites", favoriteRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/reservations", reservationRouter);
// Garage register and invoicing: unavailable in showcase mode (SHOWCASE_MODE).
apiRouter.use("/sales", garageOnly, saleRouter);
apiRouter.use("/stock", garageOnly, stockVehicleRouter);
apiRouter.use("/alerts", searchAlertRouter);
