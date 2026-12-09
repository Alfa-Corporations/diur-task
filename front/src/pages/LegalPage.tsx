import { Link } from "react-router-dom";
import { Card } from "react-bootstrap";

type LegalDocument = "privacy" | "terms";

/** Muestra la política de privacidad o los términos de uso de la aplicación. */
export function LegalPage({ document }: { document: LegalDocument }) {
  const isPrivacy = document === "privacy";

  return (
    <main className="legal-page">
      <Card className="dashboard-card">
        <Card.Body>
          <Link className="legal-back-link" to="/">
            Volver a DIUR TASK
          </Link>
          <p className="eyebrow mt-4">DIUR TASK · Aviso legal</p>
          <h1 className="mb-4">
            {isPrivacy ? "Política de privacidad" : "Términos y condiciones"}
          </h1>
          {isPrivacy ? <PrivacyContent /> : <TermsContent />}
          <p className="mt-4 mb-0 text-secondary">
            DIUR TASK es un proyecto independiente, desarrollado y mantenido por una persona natural
            con motivos de servicio y ayuda al prójimo. No pertenece, no es operado ni está afiliado
            a La Iglesia de Jesucristo de los Santos de los Últimos Días.
          </p>
        </Card.Body>
      </Card>
    </main>
  );
}

/** Explica qué datos procesa DIUR TASK, para qué se usan y cómo solicitar ayuda. */
function PrivacyContent() {
  return (
    <>
      <p>
        Esta política describe el tratamiento de datos en DIUR TASK, una agenda administrativa
        personal. La aplicación no es un sistema oficial de la Iglesia ni sustituye sus
        aplicaciones, registros o canales de comunicación.
      </p>
      <h2>Datos que puedes guardar</h2>
      <p>
        La plataforma puede procesar los datos de cuenta que proporcionas (como correo, nombre,
        llamamiento y unidad) y el contenido que agregas a tus tareas, reuniones, acuerdos,
        actividades, calendario y herramientas personales. Si compartes una reunión, las personas
        autorizadas por ti podrán verla o editarla según el permiso asignado.
      </p>
      <h2>Uso y almacenamiento</h2>
      <p>
        Los datos se usan para autenticar tu cuenta, ofrecer las funciones de organización,
        sincronizar información entre tus sesiones y aplicar las opciones de uso compartido. Parte
        de la información puede almacenarse localmente en el dispositivo para ofrecer funciones de
        sincronización. No introduzcas contraseñas, información financiera ni datos sensibles de
        otras personas.
      </p>
      <h2>Acceso y servicios externos</h2>
      <p>
        El administrador de la plataforma puede gestionar cuentas y unidades. El acceso a reuniones
        compartidas se limita a las personas y permisos que configure el propietario. La aplicación
        no vende tus datos. Los proveedores de alojamiento, base de datos o correo necesarios para
        operar el servicio podrían procesar datos técnicos o de cuenta. Las funciones externas, como
        un proveedor de IA, solo deben usarse cuando estén configuradas y tras revisar y confirmar
        el contenido que se enviará.
      </p>
      <h2>Seguridad, conservación y solicitudes</h2>
      <p>
        Se aplican medidas razonables para proteger la información, pero ningún servicio conectado a
        Internet puede garantizar seguridad absoluta. Los datos se conservan mientras la cuenta y el
        servicio los necesiten. Para solicitar acceso, corrección o eliminación, o para hacer
        preguntas sobre privacidad, contacta al administrador de la plataforma por el canal con el
        que te proporcionó acceso.
      </p>
      <h2>Cambios a esta política</h2>
      <p>
        Esta política puede actualizarse cuando cambien las funciones o el tratamiento de datos.
        Revisa esta página periódicamente para consultar la versión vigente.
      </p>
    </>
  );
}

/** Define las reglas de uso, las limitaciones y la independencia de DIUR TASK. */
function TermsContent() {
  return (
    <>
      <p>
        Al usar DIUR TASK aceptas estos términos. Si no estás de acuerdo, deja de usar la
        aplicación. DIUR TASK es una herramienta independiente de agenda administrativa personal,
        creada para ayudar a organizar tareas relacionadas con el servicio.
      </p>
      <h2>Sin afiliación ni sustitución</h2>
      <p>
        DIUR TASK no pertenece, no está patrocinada ni respaldada por La Iglesia de Jesucristo de
        los Santos de los Últimos Días. No sustituye ninguna aplicación, registro, instrucción,
        comunicación ni procedimiento oficial. Verifica la información importante en los canales
        oficiales correspondientes.
      </p>
      <h2>Responsabilidad de la cuenta y del contenido</h2>
      <p>
        Eres responsable de mantener segura tu cuenta y de que la información que agregues sea
        apropiada para esta agenda. No incluyas información confidencial o sensible de terceros sin
        autorización. Al compartir reuniones, comprueba los destinatarios y el permiso antes de
        guardar los cambios.
      </p>
      <h2>Disponibilidad y cambios</h2>
      <p>
        La aplicación se ofrece para organización personal y puede cambiar, interrumpirse o dejar de
        estar disponible. No se garantiza que esté libre de errores, que conserve indefinidamente
        toda la información ni que sustituya copias de seguridad o medios oficiales. Conserva por tu
        cuenta los datos que sean importantes.
      </p>
      <h2>Uso aceptable y administración</h2>
      <p>
        No uses la plataforma para infringir la ley, vulnerar derechos de otras personas o acceder
        sin autorización a datos ajenos. El administrador puede aprobar o revocar cuentas y
        gestionar el catálogo de unidades y llamamientos para mantener el servicio.
      </p>
      <h2>Actualizaciones y contacto</h2>
      <p>
        Estos términos pueden actualizarse para reflejar cambios del servicio. El uso continuado
        después de publicar una actualización implica que aceptas los términos revisados. Para
        consultas, contacta al administrador de la plataforma por el canal con el que te proporcionó
        acceso.
      </p>
    </>
  );
}
