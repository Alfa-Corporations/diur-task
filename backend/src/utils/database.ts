import { Sequelize } from "sequelize";
import { env } from "../config/env.js";

const database = new Sequelize({
  database: env.DB_NAME,
  username: env.DB_USER,
  host: env.DB_HOST,
  port: env.DB_PORT,
  password: env.DB_PASSWORD,
  dialect: "postgres",
  logging: false,
});

export default database;
