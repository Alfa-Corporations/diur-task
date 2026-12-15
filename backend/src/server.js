require("dotenv").config();

const app = require("./app");
const http = require("http");
const swaggerDocs = require("../swagger");
const socketIO = require("socket.io");

const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: "*"
  }
});

require("./socket.io")(io);

app.set("io", io);

const PORT = process.env.PORT || 8000;

app.locals.ready
  .then(() => {
    const stopReminderScheduler = require("./services/ReminderScheduler").startReminderScheduler();
    server.on("close", stopReminderScheduler);
    server.listen(PORT, () => {
      console.log("servidor corriendo");
      swaggerDocs(app, PORT);
    });
  })
  .catch(() => {
    process.exitCode = 1;
  });
