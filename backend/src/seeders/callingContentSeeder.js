const {
  Calling,
  CallingResponsibility,
  CallingActivity,
  CallingResource,
} = require("../models");

const VERIFIED_AT = new Date("2026-03-20T00:00:00.000Z");
const HANDBOOK = "https://www.churchofjesuschrist.org/study/manual/general-handbook";

const ROLE_CONTENT = [
  {
    name: "Obispo",
    level: "WARD",
    chapter: "7",
    section: "7.1",
    purpose: "Coordinar la obra del barrio y cuidar de sus miembros, con atención especial a la nueva generación.",
    responsibilities: [
      {
        key: "coordinate-work",
        title: "Coordinar la obra del barrio",
        description:
          "Coordinar la obra de salvación y exaltación del barrio, incluido el cuidado de los necesitados.",
        section: "7.1",
      },
      {
        key: "ward-council",
        title: "Dirigir el consejo de barrio",
        description:
          "Dirigir el consejo de barrio para coordinar el servicio y dar seguimiento a las asignaciones.",
        section: "7.1.1.3",
      },
      {
        key: "records-finances",
        title: "Supervisar registros y recursos del barrio",
        description:
          "Supervisar los registros, las finanzas y el uso del centro de reuniones.",
        section: "7.1",
      },
    ],
  },
  {
    name: "Presidente del cuórum de élderes",
    level: "WARD",
    chapter: "8-elders-quorum",
    section: "8.2",
    purpose:
      "Ayudar a los miembros del cuórum a participar en la obra de salvación y exaltación.",
    responsibilities: [
      {
        key: "plan-quorum",
        title: "Planificar reuniones y actividades del cuórum",
        description:
          "Planificar reuniones, actividades, ministración y proyectos de servicio considerando las necesidades del cuórum y la coordinación con el obispo.",
        section: "8.2; 8.3",
      },
      {
        key: "coordinate-needs",
        title: "Coordinar el apoyo a los miembros",
        description:
          "Deliberar con la presidencia de la Sociedad de Socorro y bajo la coordinación del obispo para responder a necesidades de los miembros.",
        section: "8.2.2.3",
      },
    ],
  },
  {
    name: "Presidente de la Sociedad de Socorro",
    level: "WARD",
    chapter: "9-relief-society",
    section: "9.2; 9.3.2.2",
    purpose:
      "Dirigir los esfuerzos de la Sociedad de Socorro para servir, cultivar unidad y apoyar a las hermanas.",
    responsibilities: [
      {
        key: "organize-ministering",
        title: "Organizar y supervisar la ministración",
        description:
          "Organizar y supervisar la ministración, coordinar asignaciones con el cuórum de élderes y realizar entrevistas de ministración al menos trimestralmente.",
        section: "9.3.2.2",
      },
      {
        key: "plan-society",
        title: "Planificar reuniones y actividades",
        description:
          "Planificar reuniones, actividades, ministración y proyectos de servicio para apoyar el propósito de la Sociedad de Socorro.",
        section: "9.2",
      },
      {
        key: "coordinate-needs",
        title: "Coordinar el cuidado de los necesitados",
        description:
          "Coordinar con el cuórum de élderes y bajo la guía del obispo los esfuerzos para atender necesidades de los miembros.",
        section: "9.2.2",
      },
    ],
  },
  {
    name: "Presidenta de las Mujeres Jóvenes",
    level: "WARD",
    chapter: "11-young-women",
    section: "11.3.2",
    purpose:
      "Apoyar a las jóvenes para que se acerquen a Jesucristo y participen en la obra de Dios.",
    responsibilities: [
      {
        key: "minister-youth",
        title: "Ministrar a las jóvenes",
        description:
          "Ministrar individualmente a las jóvenes, orientar a sus presidencias de grupo y reunirse con el obispo con regularidad.",
        section: "11.3.2",
      },
      {
        key: "plan-young-women",
        title: "Coordinar reuniones, servicio y actividades",
        description:
          "Coordinar con el obispado las reuniones, los proyectos de servicio y las actividades de la organización.",
        section: "11.3.1; 11.3.2",
      },
      {
        key: "activity-safety",
        title: "Considerar las pautas de seguridad para actividades",
        description:
          "Al planificar actividades, considerar las pautas oficiales de seguridad y la presencia de dos adultas responsables.",
        section: "11.3.2",
      },
    ],
  },
  {
    name: "Presidenta de la Primaria",
    level: "WARD",
    chapter: "12-primary",
    section: "12.3.2",
    purpose:
      "Ayudar a los niños a aprender el Evangelio y apoyar a sus familias, líderes y maestros.",
    responsibilities: [
      {
        key: "ward-council",
        title: "Representar a la Primaria en el consejo de barrio",
        description:
          "Ayudar al consejo de barrio a comprender las circunstancias de los niños para mejorar el servicio a ellos y a sus familias.",
        section: "12.3.2",
      },
      {
        key: "support-teachers",
        title: "Orientar y apoyar a líderes y maestros",
        description:
          "Enseñar sus responsabilidades a líderes y maestros de la Primaria y brindarles orientación y apoyo.",
        section: "12.3.2",
      },
      {
        key: "plan-primary",
        title: "Planificar las reuniones de la Primaria",
        description:
          "Planificar y dirigir la apertura de las reuniones dominicales de la Primaria.",
        section: "12.3.2",
      },
    ],
  },
  {
    name: "Presidente de la Escuela Dominical",
    level: "WARD",
    chapter: "13-sunday-school",
    section: "13.2.2.2",
    purpose:
      "Apoyar el aprendizaje y la enseñanza del Evangelio centrados en el hogar y apoyados por la Iglesia.",
    responsibilities: [
      {
        key: "improve-teaching",
        title: "Apoyar el aprendizaje y la enseñanza",
        description:
          "Supervisar los esfuerzos por mejorar el aprendizaje y la enseñanza del Evangelio en el hogar y en la Iglesia.",
        section: "13.2.2.2",
      },
      {
        key: "organize-classes",
        title: "Organizar las clases de la Escuela Dominical",
        description:
          "Organizar las clases para adultos y jóvenes con la aprobación del obispado.",
        section: "13.2.2.2; 13.3",
      },
      {
        key: "teacher-council",
        title: "Apoyar el consejo de maestros",
        description:
          "Dirigir las reuniones del consejo de maestros bajo la guía del obispo.",
        section: "13.2.2.2; 13.4",
      },
    ],
  },
];

/** Inserta material inicial con referencias oficiales sin reemplazar contenido editorial existente. */
async function seedCallingContent() {
  const callings = await Calling.findAll({ where: { isActive: true } });
  const resources = [];
  const suggestions = [];

  for (const calling of callings) {
    resources.push({
      callingId: calling.id,
      seedKey: `${calling.key}:resource:chapter-30`,
      title: "Manual General: Llamamientos en la Iglesia",
      description:
        "Referencia general sobre los llamamientos. No sustituye las instrucciones de los líderes ni identifica por sí sola responsabilidades específicas del puesto.",
      url: `${HANDBOOK}/30-callings-in-the-church?lang=spa`,
      resourceType: "OFFICIAL_REFERENCE",
      contentStatus: "VERIFIED_OFFICIAL",
      verifiedAt: VERIFIED_AT,
    });
    suggestions.push({
      callingId: calling.id,
      seedKey: `${calling.key}:activity:align-expectations`,
      title: "Acordar prioridades y recursos con el líder que extendió el llamamiento",
      description:
        "Sugerencia organizativa para confirmar qué responsabilidades, reuniones y recursos corresponden localmente antes de configurar tareas recurrentes.",
      activityType: "ORGANIZATION_SUGGESTION",
      frequency: "NONE",
      sourceUrl: `${HANDBOOK}/30-callings-in-the-church?lang=spa`,
    });
  }

  if (resources.length) {
    await CallingResource.bulkCreate(resources, { ignoreDuplicates: true });
  }
  if (suggestions.length) {
    await CallingActivity.bulkCreate(suggestions, { ignoreDuplicates: true });
  }

  for (const content of ROLE_CONTENT) {
    const calling = callings.find(
      (item) => item.name === content.name && item.level === content.level,
    );
    if (!calling) continue;

    const sourceUrl = `${HANDBOOK}/${content.chapter}?lang=spa`;
    const description = `Contenido basado en el capítulo ${content.chapter} del Manual General; confirmar su aplicación local con los líderes correspondientes.`;
    const hasExistingEditorial = Boolean(
      calling.description || calling.purpose || calling.sourceUrl,
    );
    await calling.update({
      description: calling.description || description,
      purpose: calling.purpose || content.purpose,
      sourceName: calling.sourceName || "Manual General",
      sourceUrl: calling.sourceUrl || sourceUrl,
      sourceSection: calling.sourceSection || content.section,
      lastVerifiedAt: calling.lastVerifiedAt || VERIFIED_AT,
      contentStatus:
        !hasExistingEditorial && calling.contentStatus === "PENDING_REVIEW"
          ? "VERIFIED_OFFICIAL"
          : calling.contentStatus,
    });

    const responsibilities = content.responsibilities.map((responsibility) => ({
      callingId: calling.id,
      seedKey: `${calling.key}:responsibility:${responsibility.key}`,
      title: responsibility.title,
      description: responsibility.description,
      contentStatus: "VERIFIED_OFFICIAL",
      sourceName: "Manual General",
      sourceUrl,
      sourceSection: responsibility.section,
      verifiedAt: VERIFIED_AT,
      isActive: true,
    }));
    await CallingResponsibility.bulkCreate(responsibilities, { ignoreDuplicates: true });

    const seededResponsibilities = await CallingResponsibility.findAll({
      where: { callingId: calling.id },
    });
    const bySeedKey = new Map(seededResponsibilities.map((item) => [item.seedKey, item]));
    const activities = content.responsibilities.map((responsibility) => {
      const responsibilityRecord = bySeedKey.get(
        `${calling.key}:responsibility:${responsibility.key}`,
      );
      return {
        callingId: calling.id,
        responsibilityId: responsibilityRecord?.id || null,
        seedKey: `${calling.key}:activity:${responsibility.key}`,
        title: responsibility.title,
        description:
          "Actividad documentada derivada de la responsabilidad. La frecuencia queda sin fijar; acuerda la planificación local antes de crear recurrencias.",
        activityType: "DOCUMENTED_RESPONSIBILITY",
        frequency: "NONE",
        sourceUrl,
      };
    });
    await CallingActivity.bulkCreate(activities, { ignoreDuplicates: true });

    await CallingResource.bulkCreate(
      [
        {
          callingId: calling.id,
          seedKey: `${calling.key}:resource:chapter-${content.chapter}`,
          title: `Manual General: capítulo ${content.chapter}`,
          description: `Referencia específica para ${calling.name}; revisar también las instrucciones locales.`,
          url: sourceUrl,
          resourceType: "OFFICIAL_REFERENCE",
          contentStatus: "VERIFIED_OFFICIAL",
          verifiedAt: VERIFIED_AT,
        },
      ],
      { ignoreDuplicates: true },
    );
  }

  return { callings: callings.length, resources: resources.length, suggestions: suggestions.length };
}

module.exports = { seedCallingContent, ROLE_CONTENT };
