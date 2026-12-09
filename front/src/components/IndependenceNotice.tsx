import { useState } from "react";
import { Alert } from "react-bootstrap";
import { Link } from "react-router-dom";

const DISMISSED_KEY = "diur-independence-notice-dismissed";

/** Presenta una sola vez el aviso de independencia y alcance de DIUR TASK por dispositivo. */
export function IndependenceNotice() {
  const [visible, setVisible] = useState(() => localStorage.getItem(DISMISSED_KEY) !== "true");

  if (!visible) return null;

  return (
    <Alert
      variant="info"
      dismissible
      onClose={() => {
        localStorage.setItem(DISMISSED_KEY, "true");
        setVisible(false);
      }}
    >
      <strong>Aviso de independencia:</strong> DIUR TASK no sustituye ninguna aplicación ni recurso
      oficial de La Iglesia de Jesucristo de los Santos de los Últimos Días. Es una agenda
      administrativa personal para organizar el servicio y, aunque pueda usarse en contextos de la
      Iglesia, no pertenece ni está afiliada a ella. Fue creada y es mantenida independientemente
      por una persona natural con motivos de servicio y ayuda al prójimo. Consulta la{" "}
      <Link to="/politica-de-privacidad">Política de privacidad</Link> y los{" "}
      <Link to="/terminos-y-condiciones">Términos y condiciones</Link>.
    </Alert>
  );
}
