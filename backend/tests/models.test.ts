import { describe, expect, it } from "vitest";
import { initModels } from "../src/models/init-models.js";
import { models } from "../src/models/index.js";

describe("Sequelize model registry", () => {
  it("defines all application tables and user relationships", () => {
    initModels();

    expect(Object.keys(models)).toHaveLength(26);
    const userRelations = Object.values(models.User.associations).map(
      (association) => association.target,
    );
    expect(userRelations).toContain(models.Task);
    expect(userRelations).toContain(models.Meeting);
    expect(userRelations).toContain(models.UserPreferences);
    expect(models.Task.associations.Meeting?.target).toBe(models.Meeting);
    expect(models.Task.associations.Agreement?.target).toBe(models.Agreement);
    expect(models.Meeting.associations.AgendaItems?.target).toBe(models.AgendaItem);
  });
});
