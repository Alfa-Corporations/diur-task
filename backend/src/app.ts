import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
//import { corsOrigins } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { originGuard } from "./middleware/origin-guard.js";
import { requestLogger } from "./middleware/request-logger.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { taskRouter } from "./modules/tasks/task.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { meetingRouter } from "./modules/meetings/meeting.routes.js";
import { agendaRouter } from "./modules/meetings/agenda.routes.js";
import { agreementRouter } from "./modules/agreements/agreement.routes.js";
import { activityRouter } from "./modules/activities/activity.routes.js";
import { calendarRouter } from "./modules/calendar/calendar.routes.js";
import { goalRouter } from "./modules/goals/goals.routes.js";
import { habitRouter } from "./modules/habits/habits.routes.js";
import { privateContentRouter } from "./modules/private-content/private-content.routes.js";
import { communicationsRouter } from "./modules/communications/communications.routes.js";
import { notificationRouter } from "./modules/notifications/notifications.routes.js";
import { reportsRouter } from "./modules/reports/reports.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";
import { syncRouter } from "./modules/sync/sync.routes.js";
import { AppError } from "./shared/errors.js";
import { env } from "./config/env.js";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./docs/openapi.js";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use(requestLogger);
app.use(helmet());
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
}/**{
    credentials: true,
    //Valida el origen CORS de la petición.
    origin: (origin, callback) => callback(null, !origin || corsOrigins.has(origin)),
  }**/),
);
app.use(originGuard);
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.get("/api/openapi.json", (_request, response) => {
  response.json(openApiDocument);
});
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    explorer: true,
    customSiteTitle: "DIUR TASK API - Swagger",
    swaggerOptions: { withCredentials: true },
  }),
);

const api = express.Router();
api.use("/auth", authRouter);
api.use("/profile", profileRouter);
api.use("/tasks", taskRouter);
api.use("/dashboard", dashboardRouter);
api.use("/meetings", meetingRouter);
api.use("/meetings", agendaRouter);
api.use("/agreements", agreementRouter);
api.use("/activities", activityRouter);
api.use("/calendar", calendarRouter);
api.use("/goals", goalRouter);
api.use("/habits", habitRouter);
api.use("/personal", privateContentRouter);
api.use("/communications", communicationsRouter);
api.use("/notifications", notificationRouter);
api.use("/reports", reportsRouter);
api.use("/ai", aiRouter);
api.use("/sync", syncRouter);
app.use("/api/v1", api);

app.use((_request, _response, next) => {
  next(new AppError(404, "Not found", "NOT_FOUND"));
});
app.use(errorHandler);
